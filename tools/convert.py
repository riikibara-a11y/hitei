# Turns MakeHuman's CC0 assets into one small binary plus textures for the browser.
# python tools/convert.py <folder with repo/, sys/, hair/>  ->  public/char/
import sys, os, glob, json, re
import numpy as np
from PIL import Image, ImageFilter
R, OUT = sys.argv[1], sys.argv[2]; D = R + '/repo/makehuman/data/'; T = D + 'targets/'
os.makedirs(OUT, exist_ok=True); blob = bytearray(); man = {'v': 1}
def put(a, t):
    a = np.ascontiguousarray(a, dtype=t)
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size), {'uint16': 'u2', 'int16': 'i2', 'uint8': 'u1', 'float32': 'f4', 'uint32': 'u4'}[np.dtype(t).name]]
def obj(path, group=None):
    V, VT, F, g = [], [], [], ''
    for l in open(path, encoding='utf8', errors='ignore'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': V.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1]
        elif p[0] == 'f' and (group is None or g == group): F.append([tuple(int(a or 1) - 1 for a in (q.split('/') + ['1'])[:2]) for q in p[1:]])
    return np.array(V, float), np.array(VT, float) if VT else np.zeros((1, 2)), F
def surface(F, VT):
    ids, pos, uv, tri = {}, [], [], []
    for f in F:
        k = []
        for c in f:
            if c not in ids: ids[c] = len(pos); pos.append(c[0]); uv.append(VT[c[1]])
            k.append(ids[c])
        for i in range(1, len(k) - 1): tri += [k[0], k[i], k[i + 1]]
    uv = np.array(uv)
    return {'pos': put(pos, 'uint16'), 'uv': put(uv, 'float32'), 'tri': put(tri, 'uint16' if len(pos) < 65536 else 'uint32')}
# --- base mesh
V, VT, F = obj(D + '3dobjs/base.obj', 'body'); N = len(V); man['n'] = N; man['base'] = put(V, 'float32'); man['body'] = surface(F, VT); print('verts', N, 'faces', len(F))
# --- skeleton: 163 bones folded into the ones the game moves
rig = json.load(open(D + 'rigs/default.mhskel')); W = json.load(open(D + 'rigs/default_weights.mhw'))['weights']; par = {k: v['parent'] for k, v in rig['bones'].items()}
B = [('hips', None, 'root'), ('spine', 'hips', 'spine04'), ('chest', 'spine', 'spine02'), ('neck', 'chest', 'neck01'), ('head', 'neck', 'head'), ('jaw', 'head', 'jaw'), ('eyeL', 'head', 'eye.L'), ('eyeR', 'head', 'eye.R')]
for s in 'LR':
    B += [('clav' + s, 'chest', 'clavicle.' + s), ('arm' + s, 'clav' + s, 'upperarm01.' + s), ('fore' + s, 'arm' + s, 'lowerarm01.' + s), ('twist' + s, 'fore' + s, 'lowerarm02.' + s), ('hand' + s, 'twist' + s, 'wrist.' + s)]
    for f in range(1, 6): B += [(f'f{f}a{s}', 'hand' + s, f'finger{f}-1.{s}'), (f'f{f}b{s}', f'f{f}a{s}', f'finger{f}-2.{s}'), (f'f{f}c{s}', f'f{f}b{s}', f'finger{f}-3.{s}')]
    B += [('thigh' + s, 'hips', 'upperleg01.' + s), ('shin' + s, 'thigh' + s, 'lowerleg01.' + s), ('foot' + s, 'shin' + s, 'foot.' + s), ('toe' + s, 'foot' + s, 'toe1-1.' + s)]
src = {m: i for i, (_, _, m) in enumerate(B)}
def owner(b):
    if re.match(r'toe\d', b): return src['toe1-1.' + b[-1]]
    if b.startswith('metacarpal'): return src['wrist.' + b[-1]]
    if b.startswith(('tongue', 'oris06', 'oris07', 'special04', 'oris01', 'oris02')): return src['jaw'] if b.startswith('tongue') or b in ('special04', 'oris01', 'oris02', 'oris06.L', 'oris06.R', 'oris07.L', 'oris07.R') else src['head']
    while b not in src: b = par[b]
    return src[b]
w = np.zeros((N, len(B)))
for b, l in W.items():
    o = owner(b)
    for i, x in l: w[i, o] += x
names = [b[0] for b in B]; top = np.argsort(-w, 1)[:, :4]; tw = np.take_along_axis(w, top, 1); s = tw.sum(1, keepdims=True); s[s == 0] = 1; tw = tw / s; tw[(w.sum(1) == 0), 0] = 1
man['skin'] = {'i': put(top, 'uint8'), 'w': put(np.round(tw * 255), 'uint8')}
J = rig['joints']; man['bones'] = [[n, names.index(p) if p else -1, J[m + '____head'], J[m + '____tail']] for n, p, m in B]
g, cur = [], ''
for l in open(D + '3dobjs/base.obj'):
    if l.startswith('g '): cur = l.split()[1]
    elif l.startswith('f ') and cur == 'joint-ground': g += [int(q.split('/')[0]) - 1 for q in l.split()[1:]]
man['ground'] = sorted(set(g)); print('ground', man['ground'])
# --- shapes
def tgt(paths):
    d = np.zeros((N, 3))
    for p in paths:
        for l in open(T + p + '.target'):
            if l[0] in '#\n': continue
            i, x, y, z = l.split()[:4]; d[int(i)] += [float(x), float(y), float(z)]
    return d
man['t'] = {}
def shape(name, *paths):
    d = tgt(paths); i = np.where(np.abs(d).max(1) > .0008)[0]; man['t'][name] = [put(i, 'uint16'), put(np.round(d[i] * 1000), 'int16')]
def pair(name, base, a='decr', b='incr', lr=False):
    for s, x in (('-', a), ('+', b)):
        f = base + '-' + x; dirn, fn = f.rsplit('/', 1); shape(name + s, *([f'{dirn}/l-{fn}', f'{dirn}/r-{fn}'] if lr else [f]))
for G, gn in (('male', 'm'), ('female', 'f')):
    for m in ('min', 'average', 'max'):
        for k in ('min', 'average', 'max'):
            shape(f'{gn}.y.{m[:3]}.{k[:3]}', f'macrodetails/universal-{G}-young-{m}muscle-{k}weight')
            if m == 'average': shape(f'{gn}.o.{m[:3]}.{k[:3]}', f'macrodetails/universal-{G}-old-{m}muscle-{k}weight')
    for e in ('caucasian', 'asian', 'african'): shape(f'{gn}.e.{e[:3]}', f'macrodetails/{e}-{G}-young')
    a = f'{G}-young-averagemuscle-averageweight'; pair(f'{gn}.height', f'macrodetails/height/{a}', 'minheight', 'maxheight'); shape(f'{gn}.ideal', f'macrodetails/proportions/{a}-idealproportions')
a = 'breast/female-young-averagemuscle-averageweight-'; shape('cup-', a + 'mincup-averagefirmness'); shape('cup+', a + 'maxcup-averagefirmness'); shape('firm-', a + 'averagecup-minfirmness'); shape('firm+', a + 'averagecup-maxfirmness')
M = 'measure/measure-'
for n, b in dict(shoulder=M + 'shoulder-dist', neckw=M + 'neck-circ', bust=M + 'bust-circ', waist=M + 'waist-circ', hips=M + 'hips-circ', uarm=M + 'upperarm-circ', wrist=M + 'wrist-circ', thigh=M + 'thigh-circ', calf=M + 'calf-circ', ankle=M + 'ankle-circ', armlen=M + 'upperarm-length', forelen=M + 'lowerarm-length', leglen=M + 'upperleg-height', shinlen=M + 'lowerleg-height', necklen=M + 'neck-height', pec='torso/torso-muscle-pectoral', back='torso/torso-muscle-dorsi', vshape='torso/torso-vshape', torso='torso/torso-scale-vert', depth='torso/torso-scale-depth', belly='stomach/stomach-pregnant', abs='stomach/stomach-tone', butt='buttocks/buttocks-volume', hipd='hip/hip-scale-depth').items(): pair(n, b)
for n, b in dict(farm='armslegs/lowerarm-fat', deltoid='armslegs/upperarm-shoulder-muscle', bicep='armslegs/upperarm-muscle', legmus='armslegs/upperleg-muscle', hand='armslegs/hand-scale', foot='armslegs/foot-scale', fingers='armslegs/hand-fingers-diameter').items(): pair(n, b, lr=True)
for n in ('oval', 'round', 'square', 'rectangular', 'triangular', 'invertedtriangular', 'diamond'): shape('h.' + n[:5], 'head/head-' + n)
for n, b, *x in [('age', 'head/head-age'), ('fat', 'head/head-fat'), ('headw', 'head/head-scale-horiz'), ('headh', 'head/head-scale-vert'), ('headd', 'head/head-scale-depth'), ('fore', 'forehead/forehead-scale-vert'), ('temple', 'forehead/forehead-temple'), ('nubian', 'forehead/forehead-nubian'),
  ('browa', 'eyebrows/eyebrows-angle', 'down', 'up'), ('browy', 'eyebrows/eyebrows-trans', 'down', 'up'), ('browz', 'eyebrows/eyebrows-trans', 'backward', 'forward'), ('double', 'neck/neck-double'),
  ('nosew', 'nose/nose-scale-horiz'), ('noseh', 'nose/nose-scale-vert'), ('nosed', 'nose/nose-scale-depth'), ('noseb', 'nose/nose-width1'), ('hump', 'nose/nose-hump'), ('curve', 'nose/nose-curve', 'concave', 'convex'), ('tip', 'nose/nose-point', 'down', 'up'), ('tipw', 'nose/nose-point-width'), ('nostril', 'nose/nose-nostrils-width'), ('nosey', 'nose/nose-trans', 'down', 'up'),
  ('mouthw', 'mouth/mouth-scale-horiz'), ('mouthy', 'mouth/mouth-trans', 'down', 'up'), ('ulip', 'mouth/mouth-upperlip-volume'), ('llip', 'mouth/mouth-lowerlip-volume'), ('smile', 'mouth/mouth-angles', 'down', 'up'), ('philtrum', 'mouth/mouth-philtrum-volume'),
  ('chinw', 'chin/chin-width'), ('chinh', 'chin/chin-height'), ('chinp', 'chin/chin-prominent'), ('prog', 'chin/chin-prognathism'), ('cleft', 'chin/chin-cleft'), ('jaw', 'chin/chin-bones'), ('jowl', 'chin/chin-jaw-drop')]: pair(n, b, *x)
for n, b, *x in [('eyes', 'eyes/eye-scale'), ('eyey', 'eyes/eye-trans', 'down', 'up'), ('eyex', 'eyes/eye-trans', 'in', 'out'), ('eyeh', 'eyes/eye-height2'), ('eyein', 'eyes/eye-corner1', 'down', 'up'), ('eyeout', 'eyes/eye-corner2', 'down', 'up'), ('fold', 'eyes/eye-eyefold', 'up', 'down'), ('epi', 'eyes/eye-epicanthus', 'out', 'in'), ('bag', 'eyes/eye-bag'), ('cheekb', 'cheek/cheek-bones'), ('cheekv', 'cheek/cheek-volume'), ('cheeky', 'cheek/cheek-trans', 'down', 'up'), ('hollow', 'cheek/cheek-inner', 'incr', 'decr'),
  ('ears', 'ears/ear-scale'), ('earw', 'ears/ear-wing'), ('lobe', 'ears/ear-lobe'), ('eart', 'ears/ear-shape', 'round', 'pointed')]: pair(n, b, *x, lr=True)
X = 'expression/units/caucasian/'; shape('x.blink', X + 'eye-left-closure', X + 'eye-right-closure'); shape('x.wide', X + 'eye-left-opened-up', X + 'eye-right-opened-up'); shape('x.open', X + 'mouth-open'); shape('x.smile', X + 'mouth-corner-puller'); shape('x.sad', X + 'mouth-depression'); shape('x.frown', X + 'eyebrows-left-down', X + 'eyebrows-right-down'); shape('x.fear', X + 'eyebrows-left-inner-up', X + 'eyebrows-right-inner-up')
# --- anything fitted onto the body
def comps(n, F):
    p = list(range(n))
    def f(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for q in F:
        for c in q[1:]: p[f(c[0])] = f(q[0][0])
    return np.array([f(i) for i in range(n)])
def fit(folder, key=None, keep=None):
    c = glob.glob(folder + '/*.mhclo')[0]; ref, wt, off, dele, mode, sc, of = [], [], [], [], '', {}, None
    for l in open(c, encoding='utf8', errors='ignore'):
        p = l.split('#')[0].split()
        if not p: continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'): sc[p[0][0]] = [int(p[1]), int(p[2]), float(p[3])]; continue
        if p[0] == 'obj_file': of = ' '.join(p[1:]); continue
        if p[0] == 'verts': mode = 'v'; continue
        if p[0] == 'delete_verts': mode = 'd'; continue
        if re.match(r'^-?\d', p[0]) is None: mode = mode if mode == 'v' and not ref else ''; continue
        if mode == 'v':
            if len(p) == 1: ref.append([int(p[0])] * 3); wt.append([1, 0, 0]); off.append([0, 0, 0])
            elif len(p) >= 9 or len(p) in (6,): ref.append([int(x) for x in p[:3]]); wt.append([float(x) for x in p[3:6]]); off.append([float(x) for x in p[6:9]] if len(p) >= 9 else [0, 0, 0])
        elif mode == 'd':
            q = ' '.join(p).replace(' - ', '-').split()
            for x in q:
                a = x.split('-'); dele += list(range(int(a[0]), int(a[-1]) + 1))
    v, vt, f = obj(folder + '/' + of); assert len(ref) == len(v), (folder, len(ref), len(v))
    ref, wt, off = np.array(ref), np.array(wt), np.array(off)
    if keep is not None:
        id = comps(len(v), f); ok = {k for k in set(id) if keep(v[id == k], (id == k).sum())}; f = [q for q in f if id[q[0][0]] in ok]
    used = sorted({c[0] for q in f for c in q}); re_ = {a: i for i, a in enumerate(used)}; f = [[(re_[a], b) for a, b in q] for q in f]; ref, wt, off = ref[used], wt[used], off[used]
    assert np.isfinite(off).all() and np.isfinite(wt).all(), folder
    e = {'n': len(used), 'ref': put(ref, 'uint16'), 'wt': put(wt, 'float32'), 'off': put(off, 'float32'), 'sc': [sc.get(k, [0, 0, 1]) for k in 'xyz'], **surface(f, vt)}
    if dele: e['del'] = put(sorted(set(dele)), 'uint16')
    return e
man['fit'] = {}
def tex(src, name, size=1024, gray=None, alpha=False, q=80, flat=None):
    im = Image.open(src); im = im.convert('RGBA' if alpha else 'RGB').resize((size, size), Image.LANCZOS)
    if gray:
        a = np.asarray(im).astype(float); L = a[..., :3] @ [.3, .59, .11]; m = a[..., 3] > 60 if alpha else L > 12; lo = np.average(L[m]) if m.any() else 128; L = np.clip(L / lo * gray, 0, 255); out = np.dstack([L] * 3 + ([a[..., 3]] if alpha else [])).astype('uint8'); im = Image.fromarray(out, 'RGBA' if alpha else 'RGB')
    im.save(f'{OUT}/{name}.webp', quality=q, method=6, alpha_quality=88)
C = R + '/sys/clothes/'; up = lambda lim: (lambda v, n: v[:, 1].mean() > lim); dn = lambda lim: (lambda v, n: v[:, 1].mean() <= lim)
tops = dict(tee=('male_casualsuit04', 2), teef=('female_casualsuit01', 2), long=('male_casualsuit02', 2), shirt=('male_casualsuit03', 2), blouse=('female_elegantsuit01', 2), jacket=('male_casualsuit05', 2), loose=('male_casualsuit06', 2), blazer=('male_elegantsuit01', 2))
lows = dict(jeans=('male_casualsuit04', 2), jeansf=('female_casualsuit01', 0), shorts=('female_casualsuit02', .1), skirt=('female_elegantsuit01', 1), slacks=('male_elegantsuit01', 1.5), legging=('female_sportsuit01', 1.5))
for n, (s, l) in tops.items(): man['fit']['top.' + n] = fit(C + s, keep=up(l if n != 'teef' else 2))
for n, (s, l) in lows.items(): man['fit']['low.' + n] = fit(C + s, keep=dn(l))
man['fit']['suit.dungaree'] = fit(C + 'male_worksuit01'); man['fit']['suit.denim'] = fit(C + 'male_casualsuit01')
for n, s in dict(oxford='shoes01', trainer='shoes02', loafer='shoes03', runner='shoes05').items(): man['fit']['shoe.' + n] = fit(C + s); tex(C + s + f'/{s}_diffuse.png', 'shoe.' + n, 768, gray=None if n in ('trainer',) else 150)
man['fit']['hat.fedora'] = fit(C + 'fedora01'); tex(C + 'fedora01/fedora_diffuse.png', 'hat.fedora', 512, gray=165)
for n in {s for s, _ in [*tops.values(), *lows.values()]} | {'male_worksuit01', 'male_casualsuit01'}:
    d = C + n + '/'; tex(d + n + '_diffuse.png', 'c.' + n, 1024, q=82)
    for k in ('normal', 'ao'):
        if os.path.exists(d + f'{n}_{k}.png'): tex(d + f'{n}_{k}.png', f'c.{n}.{k}', 1024, q=80)
man['ctex'] = {**{'top.' + k: v[0] for k, v in tops.items()}, **{'low.' + k: v[0] for k, v in lows.items()}, 'suit.dungaree': 'male_worksuit01', 'suit.denim': 'male_casualsuit01'}
# --- hair
H1, H2 = R + '/sys/hair/', R + '/hair/hair/'
hairs = dict(short1=H1 + 'short01', short2=H1 + 'short02', short3=H1 + 'short03', short4=H1 + 'short04', bob1=H1 + 'bob01', bob2=H1 + 'bob02', long1=H1 + 'long01', pony=H1 + 'ponytail01', braid=H1 + 'braid01', afro=H1 + 'afro01', messy=H2 + 'cortu_short_messy_hair', bangs=H2 + 'cortu_straight_bangs', shaggy=H2 + 'cortu_shaggy_green_hair', cloud=H2 + 'cortu_strawberry_cloud_hair', sleek=H2 + 'culturalibre_hair_01', crop=H2 + 'culturalibre_hair_02', chunky=H2 + 'culturalibre_hair_05', curls=H2 + 'culturalibre_hair_06', braids=H2 + 'elvs_double_mh_braid', french=H2 + 'elvs_unkempt_french_braid', wild=H2 + 'faydaen_hair_1', layered=H2 + 'o4saken_long01', bun=H2 + 'rehmanpolanski_hair_bun_brown', wavy=H2 + 'sonntag78_junglebook_hair', blunt=H2 + 'toigo_blunt_bob_with_bangs', curled=H2 + 'toigo_curled_under_bob', inverted=H2 + 'toigo_inverted_bob')
for n, d in hairs.items():
    m = open(glob.glob(d + '/*.mhmat')[0], errors='ignore').read(); t = re.search(r'^diffuseTexture\s+(.+?)\s*$', m, re.M)
    try: man['fit']['hair.' + n] = fit(d); tex(d + '/' + t[1], 'hair.' + n, 1024, gray=150, alpha=True, q=78)
    except Exception as e: man['fit'].pop('hair.' + n, None); print('hair', n, repr(e)[:200], t and t[1])
for i in (1, 2, 4, 6, 8, 9, 11, 12):
    d = R + f'/sys/eyebrows/eyebrow{i:03}'; man['fit'][f'brow.{i}'] = fit(d); m = open(glob.glob(d + '/*.mhmat')[0]).read(); tex(d + '/' + re.search(r'diffuseTexture\s+(\S+)', m)[1], f'brow.{i}', 512, alpha=True, q=82)
for i in (1, 2, 4):
    d = R + f'/sys/eyelashes/eyelashes{i:02}'; man['fit'][f'lash.{i}'] = fit(d); m = open(glob.glob(d + '/*.mhmat')[0]).read(); tex(d + '/' + re.search(r'diffuseTexture\s+(\S+)', m)[1], f'lash.{i}', 512, alpha=True, q=82)
man['fit']['eyes'] = fit(R + '/sys/eyes/low-poly'); tex(R + '/sys/eyes/materials/brown_eye.png', 'eye', 512, alpha=True, q=88); man['fit']['teeth'] = fit(R + '/sys/teeth/teeth_base'); tex(glob.glob(R + '/sys/teeth/teeth_base/*.png')[0], 'teeth', 512)
# --- skins; chest and groin are blurred out, clothes always cover them
bp = np.abs(tgt(['breast/breast-point-incr'])).max(1); mask = Image.new('L', (2048, 2048)); from PIL import ImageDraw; dr = ImageDraw.Draw(mask)
for f in F:
    v = [c[0] for c in f]; p = V[v].mean(0)
    if bp[v].max() > .02 or (abs(p[0]) < .75 and -.9 < p[1] < .55): dr.polygon([(VT[c[1]][0] * 2048, (1 - VT[c[1]][1]) * 2048) for c in f], fill=255)
mask = mask.filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.GaussianBlur(14))
S = dict(cm='young_caucasian_male2', cf='young_caucasian_female2', am='young_asian_male', af='young_asian_female', bm='young_african_male', bf='young_african_female', mm='middleage_caucasian_male', mf='middleage_caucasian_female', om='old_caucasian_male', of='old_caucasian_female'); man['tone'] = {}
for k, d in S.items():
    im = Image.open([p for p in glob.glob(R + f'/sys/skins/{d}/*.png') if 'diffuse' in p][0]).convert('RGB').resize((2048, 2048)); soft = im.resize((64, 64), Image.BOX).filter(ImageFilter.GaussianBlur(5)).resize((2048, 2048), Image.BICUBIC); im = Image.composite(soft, im, mask).resize((1536, 1536), Image.LANCZOS)
    im.save(f'{OUT}/skin.{k}.webp', quality=82, method=6); man['tone'][k] = [int(x) for x in np.median(np.asarray(im.resize((128, 128))).reshape(-1, 3), 0)]
import gzip; open(OUT + '/human.dat', 'wb').write(gzip.compress(bytes(blob), 9)); json.dump(man, open(OUT + '/human.json', 'w'), separators=(',', ':'))
# Medians include eyes and seams; these were measured on cheeks and arms.
man['tone'].update({"cm": [206, 162, 135], "cf": [228, 178, 152], "am": [206, 162, 135], "af": [229, 182, 152], "bm": [97, 64, 44], "bf": [108, 65, 45], "mm": [213, 166, 137], "mf": [219, 175, 148], "om": [232, 180, 144], "of": [219, 178, 154]})
print('bin', len(blob) // 1024, 'KB', len(man['t']), 'shapes', len(man['fit']), 'fitted', man['tone'])
