"""Build one COURT character as a low-poly game model (Quaternius Universal Base Characters, CC0).

blender -b --python build_lp.py -- CAST_JSON CHAR_ID OUT.blend

The body, hair and brows come from the base kit; clothes are cut from the body's own skin (same weights, so they move
with every animation and never poke through), pushed out and given fabric. The mouth is a painted sprite in the face
texture, switched by shape-key-like factors (mouth_open, mouth_wide, mouth_o) the way PS2 games did it, with a small jaw
drop shape key under it. All animation comes from the Universal Animation Library, which shares this skeleton.
"""
import bpy, bmesh, json, math, os, sys
import mathutils
from mathutils import Vector as V

argv = sys.argv[sys.argv.index('--') + 1:]
cast_file, cid, out_file = argv[:3]
cast = json.load(open(cast_file))
spec = cast[cid]
HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(os.path.dirname(HERE))
KIT = os.environ.get('LP_KIT', '/tmp/q')
UBC = os.path.join(KIT, 'Universal Base Characters[Standard]')
HAIRDIR = os.path.join(UBC, 'Hairstyles', 'Rigged to Head Bone', 'glTF (Godot -Unreal)')
TEX = os.path.join(UBC, 'Base Characters', 'Textures')

bpy.ops.wm.read_factory_settings(use_empty=True)
female = spec.get('base') == 'female'
bpy.ops.import_scene.gltf(filepath=os.path.join(UBC, 'Base Characters', 'Godot - UE',
                                                f"Superhero_{'Female' if female else 'Male'}_FullBody.gltf"))
for o in list(bpy.data.objects):
    if o.type in ('CAMERA', 'LIGHT') or o.name.split('.')[0] in ('Icosphere', 'Cube'):
        bpy.data.objects.remove(o)
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
rig.name = 'Rig'
body = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.lower().startswith('superhero'))
body.name = 'Body'
eyes = bpy.data.objects.get('Eyes'); brows = bpy.data.objects.get('Eyebrows')


# ---------------------------------------------------------------- materials
def mat_basic(name, rgb, rough=0.7, sheen=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    if sheen and 'Sheen Weight' in b.inputs:
        b.inputs['Sheen Weight'].default_value = sheen
    return m


def fabric(name, rgb, weave=600, rough=0.85, var=0.08, denim=False):
    """Cloth: colour with a faint large-scale variation and a fine weave bump, so it reads as fabric at 480p."""
    m = mat_basic(name, rgb, rough, 0.25 if max(rgb) > 0.12 else 0.04)  # black with sheen reads grey
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 18; n.inputs['Detail'].default_value = 3
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    lo = [max(0, c * (1 - var)) for c in rgb]; hi = [min(1, c * (1 + var)) for c in rgb]
    if denim:
        lo = [c * 0.75 for c in rgb]; hi = [min(1, c * 1.35 + 0.03) for c in rgb]
    ramp.color_ramp.elements[0].color = (*lo, 1); ramp.color_ramp.elements[1].color = (*hi, 1)
    nt.links.new(n.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    w = nt.nodes.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = weave; w.inputs['Detail'].default_value = 2
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.18
    nt.links.new(w.outputs['Fac'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m


def image_node(nt, path, interp='Linear'):
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True)
    t.interpolation = interp
    return t


def tube(name, pts, radii, mat, res=4):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = res
    cu.resolution_u = 10; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, p, r in zip(sp.bezier_points, pts, radii):
        bp.co = p; bp.radius = r; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    return ob


# ---------------------------------------------------------------- skin
skin_tex = {'light': 'T_Superhero_{}_Light_BaseColor.png' if female else 'T_Superhero_Male_Ligh.png',
            'dark': 'T_Superhero_{}_Dark_BaseColor.png' if female else 'T_Superhero_Male_Dark.png'}
tone = spec.get('skin', 'light')
skin_path = os.path.join(TEX, skin_tex['dark' if tone == 'dark' else 'light'].format('Female'))
sm = body.data.materials[0]
nt = sm.node_tree
bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
# drop the stock image links; rebuild: skin texture x tone tint, then the mouth sprites over it
for l in list(bsdf.inputs['Base Color'].links):
    nt.links.remove(l)
for l in list(bsdf.inputs['Alpha'].links):
    nt.links.remove(l)
bsdf.inputs['Alpha'].default_value = 1.0
skin = image_node(nt, skin_path)
tint = nt.nodes.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'
tint.inputs['Factor'].default_value = 1.0
nt.links.new(skin.outputs['Color'], tint.inputs['A']); tint.inputs['B'].default_value = (*spec.get('skin_tint', [1, 1, 1]), 1)
last = tint.outputs['Result']
bsdf.inputs['Roughness'].default_value = 0.62
if 'Subsurface Weight' in bsdf.inputs:
    bsdf.inputs['Subsurface Weight'].default_value = 0.0

# ---------------------------------------------------------------- geometry facts (rest pose, T-pose, faces -Y)
me = body.data
mw = body.matrix_world
vs = [mw @ v.co for v in me.vertices]
vg_names = {g.index: g.name for g in body.vertex_groups}
W = [{vg_names[g.group]: g.weight for g in v.groups} for v in me.vertices]
B = {b.name: (rig.matrix_world @ b.head_local, rig.matrix_world @ b.tail_local) for b in rig.data.bones}
top_z = max(v.z for v in vs)
head_i = [i for i, v in enumerate(vs) if v.z > B['neck_01'][1].z - 0.02]
nose_i = min(head_i, key=lambda i: vs[i].y)
nose = vs[nose_i]
vuv = {}
uvd = me.uv_layers[0].data
for p in me.polygons:
    for li, vi in zip(p.loop_indices, p.vertices):
        vuv[vi] = uvd[li].uv.copy()


def wsum(i, names):
    return sum(w for n, w in W[i].items() if n in names)


# ---------------------------------------------------------------- build and face (mesh-level, rest pose)
# girth: per-bone radial scale around the bone's own axis, blended by skin weights, so a thin arm stays an arm.
# face: jaw/cheek width, chin forward/back, all below the eyes (the eyeballs are separate and must stay seated).
def seg_closest(p, a, b):
    ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
    return a + ab * t


girth = spec.get('girth', {})
face = spec.get('face', {})
if girth or face:
    mwi = body.matrix_world.inverted()
    new = []
    for i, v in enumerate(vs):
        d = V((0, 0, 0))
        for bn, w in W[i].items():
            f = girth.get(bn)
            if f and w > 0 and bn in B:
                c = seg_closest(v, *B[bn])
                d += (v - c) * (f - 1.0) * w
        p = v + d
        if face and wsum(i, ('Head', 'neck_01')) > 0.5 and v.z < nose.z - 0.008:
            below = min(1.0, (nose.z - 0.008 - v.z) / 0.05)  # 0 at the eyes, 1 at the lips and down
            front = 1.0 if v.y < nose.y + 0.11 else 0.0
            p.x *= 1.0 + (face.get('jaw_w', 1.0) - 1.0) * below * front
            if v.z < nose.z - 0.06:  # chin block
                p.y -= face.get('chin', 0.0) * min(1.0, (nose.z - 0.06 - v.z) / 0.03) * front
            cheek = face.get('cheek', 0.0)
            if cheek and abs(v.x) > 0.03 and v.y < nose.y + 0.06:
                p.x += math.copysign(cheek, v.x) * below * (1 - below * 0.5)
        new.append(p)
    for i, p in enumerate(new):
        me.vertices[i].co = mwi @ p
    vs[:] = new


# ---------------------------------------------------------------- mouth: painted sprites + jaw drop
# Lip line = the front-most verts 4-6 cm under the nose tip; corners = widest front verts at that height.
lip_z = nose.z - (0.05 if not female else 0.045)
front = [i for i in head_i if vs[i].y < nose.y + 0.035 and abs(vs[i].z - lip_z) < 0.012]
centre_i = min((i for i in front if abs(vs[i].x) < 0.006), key=lambda i: vs[i].y)
corner_i = max(front, key=lambda i: (vs[i].x if vs[i].y < nose.y + 0.03 else -1))
uc = vuv[centre_i]; ucorner = vuv[corner_i]
half_w_uv = abs(ucorner.x - uc.x) or 0.012
print('MOUTH', vs[centre_i], 'uv', uc, 'half width uv', half_w_uv)

from PIL import Image, ImageDraw  # noqa: E402  (Blender's Python ships Pillow on this box; checked)
SZ = 2048


def sprite(name, w, h, teeth=0.35, round_=False):
    """A dark mouth opening drawn in the face's UV space; w/h in UV half-widths of the lips."""
    im = Image.new('RGBA', (SZ, SZ), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx, cy = uc.x * SZ, (1 - uc.y) * SZ
    rw = half_w_uv * SZ * w; rh = half_w_uv * SZ * h
    box = [cx - rw, cy - rh * 0.55, cx + rw, cy + rh * 1.0]
    d.ellipse(box, fill=(48, 14, 16, 255))
    if teeth:
        d.ellipse([cx - rw * 0.82, cy - rh * 0.55, cx + rw * 0.82, cy - rh * 0.55 + rh * teeth * 1.0], fill=(176, 166, 150, 255))
    d.ellipse([box[0] + rw * 0.35, box[3] - rh * 0.55, box[2] - rw * 0.35, box[3] - rh * 0.05], fill=(150, 60, 62, 255))  # tongue
    p = os.path.join('/tmp', f'lp_{cid}_{name}.png'); im.save(p)
    return p


mouths = {'mouth_open': sprite('open', 0.78, 0.55), 'mouth_wide': sprite('wide', 0.95, 0.85, teeth=0.3),
          'mouth_o': sprite('o', 0.5, 0.75, teeth=0.0)}
for key, path in mouths.items():
    t = image_node(nt, path)
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.name = key; mix.label = key
    fac = nt.nodes.new('ShaderNodeMath'); fac.operation = 'MULTIPLY'; fac.name = key + '_fac'
    fac.inputs[1].default_value = 0.0  # keyed per frame by the shot (0 shut .. 1 this mouth)
    nt.links.new(t.outputs['Alpha'], fac.inputs[0]); nt.links.new(fac.outputs['Value'], mix.inputs['Factor'])
    nt.links.new(last, mix.inputs['A']); nt.links.new(t.outputs['Color'], mix.inputs['B'])
    last = mix.outputs['Result']
nt.links.new(last, bsdf.inputs['Base Color'])

# jaw drop: chin verts under the lip line rotate down around an axis near the ears
body.shape_key_add(name='Basis', from_mix=False)
jaw = body.shape_key_add(name='jaw', from_mix=False)
pivot = V((0, nose.y + 0.09, lip_z + 0.035))
rot = mathutils.Matrix.Rotation(math.radians(7), 3, 'X')
for i in head_i:
    v = vs[i]
    if v.z < lip_z - 0.004 and v.y < nose.y + 0.09 and wsum(i, ('Head',)) > 0.3:
        fall = min(1.0, (lip_z - v.z) / 0.02) * min(1.0, max(0.0, (nose.y + 0.09 - v.y) / 0.05))
        nv = pivot + rot @ (v - pivot)
        jaw.data[i].co = mw.inverted() @ (v.lerp(nv, fall))
jaw.value = 0.0


# ---------------------------------------------------------------- clothes cut from the body
TORSO = ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r',
         'lowerarm_l', 'lowerarm_r')
LEGS = ('pelvis', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r')
FEET = ('foot_l', 'foot_r', 'ball_l', 'ball_r', 'ball_leaf_l', 'ball_leaf_r')
shoulder_x = abs(B['upperarm_l'][0].x); elbow_x = abs(B['lowerarm_l'][0].x); wrist_x = abs(B['hand_l'][0].x)
pelvis_z = B['pelvis'][0].z; ankle_z = B['foot_l'][0].z; neck_z = B['neck_01'][0].z; knee_z = B['calf_l'][0].z


def region(kind, opt):
    """A generous weight-based selection; cut_piece then trims it with clean planes (hem, sleeves, neck, waist, ankles)."""
    sel = set(); cuts = []
    sleeve = opt.get('sleeve', 'short')
    sleeve_x = {'short': shoulder_x + (elbow_x - shoulder_x) * 0.5, 'long': wrist_x - 0.02,
                'none': shoulder_x + 0.012, 'three': elbow_x + (wrist_x - elbow_x) * 0.4}[sleeve]
    if kind == 'top':
        hem = pelvis_z - 0.025 + opt.get('crop', 0.0)
        for i, v in enumerate(vs):
            if wsum(i, TORSO) > 0.3 and wsum(i, ('thigh_l', 'thigh_r')) < 0.2 and v.z > hem - 0.03 and v.z < neck_z + 0.05 and abs(v.x) < sleeve_x + 0.03 \
                    and wsum(i, ('hand_l', 'hand_r')) < 0.5:
                sel.add(i)
        cuts = [((0, 0, hem), (0, 0, 1)),                                   # hem: keep above
                ((sleeve_x, 0, 0), (-1, 0, 0)), ((-sleeve_x, 0, 0), (1, 0, 0)),  # sleeves: keep inside
                ((0, nose.y + 0.04, neck_z - 0.005), (0, 0.55, -1), 0.11)]   # crew neck (near the neck only), dips at the front
    elif kind == 'bottom':
        low = {'jeans': ankle_z + 0.045, 'shorts': knee_z + 0.06, 'cargo': knee_z - 0.05, 'skirt': knee_z + 0.12}[opt.get('cut', 'jeans')]
        waist = pelvis_z + 0.09
        for i, v in enumerate(vs):
            if wsum(i, LEGS) > 0.3 and low - 0.03 < v.z < waist + 0.04:
                sel.add(i)
        cuts = [((0, 0, waist), (0, 0, -1)), ((0, 0, low), (0, 0, 1))]
    elif kind == 'shoes':
        for i, v in enumerate(vs):
            if v.z < ankle_z + 0.08 and wsum(i, FEET + ('calf_l', 'calf_r')) > 0.3:
                sel.add(i)
        cuts = [((0, 0, ankle_z + 0.03), (0, 0, -1))]
    return sel, cuts


def cut_piece(name, sel, cuts, push, mat, smooth=2, thick=0.004):
    bm = bmesh.new(); bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in sel], context='VERTS')
    mwi = body.matrix_world.inverted()
    for c in cuts:  # clean straight edges (new verts get interpolated skin weights)
        co, no = c[0], c[1]
        if len(c) > 2:  # local cut: only faces within |x| < c[2]
            fs = [f for f in bm.faces if all(abs((body.matrix_world @ v.co).x) < c[2] for v in f.verts)]
            geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
        else:
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=mwi @ V(co), plane_no=(mwi.to_3x3() @ V(no)).normalized(),
                               clear_inner=True)
    bm.normal_update()
    boundary = {v for v in bm.verts if v.is_boundary}
    base = {v: (v.co.copy(), v.normal.copy()) for v in bm.verts}
    for v in bm.verts:
        v.co += v.normal * push
    inner = [v for v in bm.verts if v not in boundary]
    for _ in range(smooth):  # soften the skin's muscle detail so cloth drapes instead of shrink-wrapping
        bmesh.ops.smooth_vert(bm, verts=inner, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        for v in inner:  # but never sink back into the skin (that showed the underwear through the jeans)
            co, n = base[v]
            d = (v.co - co).dot(n)
            if d < push * 0.45:
                v.co += n * (push * 0.45 - d)
    nm = bpy.data.meshes.new(name); bm.to_mesh(nm); bm.free()
    ob = bpy.data.objects.new(name, nm); bpy.context.scene.collection.objects.link(ob)
    ob.matrix_world = body.matrix_world
    for g in body.vertex_groups:
        ob.vertex_groups.new(name=g.name)
    nm.materials.clear(); nm.materials.append(mat)
    for p in nm.polygons:
        p.use_smooth = True
    if name == 'Top':  # a ribbed collar along the neck hole hides the cut edge
        bmc = bmesh.new(); bmc.from_mesh(nm)
        ring = [e for e in bmc.edges if e.is_boundary and all(abs((body.matrix_world @ v.co).x) < 0.12 and (body.matrix_world @ v.co).z > neck_z - 0.12 for v in e.verts)]
        pts = []
        if ring:
            # walk the loop
            adj = {}
            for e in ring:
                a, b = e.verts; adj.setdefault(a, []).append(b); adj.setdefault(b, []).append(a)
            start = ring[0].verts[0]; prev = None; cur = start
            while True:
                pts.append(body.matrix_world @ cur.co)
                nxt = [x for x in adj.get(cur, []) if x is not prev]
                if not nxt or nxt[0] is start or len(pts) > 400:
                    break
                prev, cur = cur, nxt[0]
        bmc.free()
        if len(pts) > 6:
            pts = pts[::2]
            col = tube('Collar', pts, [0.0075] * len(pts), mat, res=2)
            col.data.splines[0].use_cyclic_u = True
            for bp in col.data.splines[0].bezier_points:
                bp.handle_left_type = bp.handle_right_type = 'AUTO'
            m_ = col.matrix_world.copy(); col.parent = rig; col.parent_type = 'BONE'; col.parent_bone = 'spine_03'
            col.matrix_world = m_
    if thick:
        s = ob.modifiers.new('rim', 'SOLIDIFY'); s.thickness = thick; s.offset = -1
    a = ob.modifiers.new('rig', 'ARMATURE'); a.object = rig
    ob.parent = rig
    return ob


def covered(sel, cuts):
    """Body verts that end up under the piece: in the selection and on the kept side of every cut."""
    out = set()
    for i in sel:
        if all((vs[i] - V(c[0])).dot(V(c[1]).normalized()) > 0.012 or (len(c) > 2 and abs(vs[i].x) >= c[2]) for c in cuts):
            out.add(i)
    return out


def hide_under(sel, name):
    """Mask the body skin fully covered by a piece (keeps a ring at the edges so no gap shows)."""
    inner = set(sel)
    for e in me.edges:
        a, b = e.vertices
        if (a in sel) != (b in sel):
            inner.discard(a); inner.discard(b)
    for _ in range(3):
        ring = set()
        for e in me.edges:
            a, b = e.vertices
            if (a in inner) != (b in inner):
                ring.add(a); ring.add(b)
        inner -= ring
    g = body.vertex_groups.new(name='hide_' + name)
    g.add(list(inner), 1.0, 'REPLACE')
    return g


hide_groups = []
pieces = {}
top = spec.get('top')
if top:
    sel, cuts = region('top', top)
    m = fabric('top', top['rgb'], var=0.06)
    pieces['top'] = cut_piece('Top', sel, cuts, top.get('push', 0.022), m, smooth=top.get('smooth', 4), thick=0.0)
    hide_groups.append(hide_under(covered(sel, cuts), 'top'))
bot = spec.get('bottom')
if bot:
    sel, cuts = region('bottom', bot)
    m = fabric('bottom', bot['rgb'], weave=900, denim=bot.get('denim', False))
    pieces['bottom'] = cut_piece('Bottom', sel, cuts, bot.get('push', 0.013), m, smooth=bot.get('smooth', 4))
    hide_groups.append(hide_under(covered(sel, cuts), 'bottom'))
sh = spec.get('shoes')
if sh:
    sel, cuts = region('shoes', sh)
    m = mat_basic('shoes', sh['rgb'], 0.55)
    pieces['shoes'] = cut_piece('Shoes', sel, cuts, sh.get('push', 0.014), m, smooth=1, thick=0.0)
    shoe = pieces['shoes']; shoe.data.materials.append(mat_basic('sole', sh.get('sole', (0.9, 0.89, 0.85)), 0.6))
    zmin = min((shoe.matrix_world @ v.co).z for v in shoe.data.vertices)
    for poly in shoe.data.polygons:  # the bottom band is the sole
        if (shoe.matrix_world @ poly.center).z < zmin + sh.get('sole_h', 0.024):
            poly.material_index = 1
    hide_groups.append(hide_under(covered(sel, cuts), 'shoes'))
if hide_groups:
    allg = body.vertex_groups.new(name='hide_all')
    for i in range(len(me.vertices)):
        if any(g.name in [body.vertex_groups[x.group].name for x in me.vertices[i].groups] for g in hide_groups):
            allg.add([i], 1.0, 'REPLACE')
    mk = body.modifiers.new('hide', 'MASK'); mk.vertex_group = 'hide_all'; mk.invert_vertex_group = True
    bpy.context.view_layer.objects.active = body
    while body.modifiers[0].name != 'hide':
        bpy.ops.object.modifier_move_up(modifier='hide')


# ---------------------------------------------------------------- hair, brows, beard (rigged to the head bone)
def add_hair(name, rgb):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(HAIRDIR, name + '.gltf'))
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.type == 'MESH' and not o.name.startswith('Icosphere'):
            o.parent = rig
            for md in o.modifiers:
                if md.type == 'ARMATURE':
                    md.object = rig
            if rgb:
                for ms in o.data.materials:
                    if not ms or not ms.use_nodes:
                        continue
                    b = next(n for n in ms.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
                    t = next((n for n in ms.node_tree.nodes if n.type == 'TEX_IMAGE' and n.outputs['Color'].is_linked
                              and any(l.to_socket == b.inputs['Base Color'] for l in n.outputs['Color'].links)), None)
                    mix = ms.node_tree.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
                    mix.inputs['Factor'].default_value = 1.0; mix.inputs['B'].default_value = (*rgb, 1)
                    if t:
                        ms.node_tree.links.new(t.outputs['Color'], mix.inputs['A'])
                    else:
                        mix.inputs['A'].default_value = (1, 1, 1, 1)
                    ms.node_tree.links.new(mix.outputs['Result'], b.inputs['Base Color'])
                    for l in list(b.inputs['Alpha'].links):
                        ms.node_tree.links.remove(l)
            o.visible_shadow = False
            o.name = name
    for o in new:
        if o.type != 'MESH' or o.name.startswith('Icosphere'):
            bpy.data.objects.remove(o)


if spec.get('hair'):
    add_hair(spec['hair'], spec.get('hair_rgb'))
if spec.get('beard'):
    add_hair('Hair_Beard', spec.get('beard_rgb', spec.get('hair_rgb')))
if brows and spec.get('brow_rgb'):
    for ms in brows.data.materials:
        b = next(n for n in ms.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        mix = ms.node_tree.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0; mix.inputs['B'].default_value = (*spec['brow_rgb'], 1)
        src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].is_linked else None
        if src:
            ms.node_tree.links.new(src, mix.inputs['A'])
        ms.node_tree.links.new(mix.outputs['Result'], b.inputs['Base Color'])
if brows:
    brows.visible_shadow = False


# ---------------------------------------------------------------- body shape (bone scale on the pose; actions key
# rotation and location only, so this stays through every animation)
for bn, s in spec.get('bones', {}).items():
    if bn in rig.pose.bones:
        rig.pose.bones[bn].scale = s if isinstance(s, list) else (s, s, s)


# ---------------------------------------------------------------- accessories, parented to the head bone
def to_head(ob):
    m = ob.matrix_world.copy()
    ob.parent = rig; ob.parent_type = 'BONE'; ob.parent_bone = 'Head'
    ob.matrix_world = m


def tube(name, pts, radii, mat, res=4):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = res
    cu.resolution_u = 10; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, p, r in zip(sp.bezier_points, pts, radii):
        bp.co = p; bp.radius = r; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    return ob


skull = [vs[i] for i in head_i if vs[i].z > top_z - 0.1]
hx = 0.0
cy = (min(v.y for v in skull) + max(v.y for v in skull)) / 2
rx = (max(v.x for v in skull) - min(v.x for v in skull)) / 2
ry = (max(v.y for v in skull) - min(v.y for v in skull)) / 2
acc = spec.get('acc', [])
if 'jester_hat' in acc:
    black = fabric('hat_black', (0.02, 0.02, 0.022), weave=900, var=0.1)
    red = fabric('hat_red', (0.45, 0.015, 0.035), weave=900, var=0.1)
    gold = mat_basic('bell_gold', (0.85, 0.62, 0.22), 0.25); gold.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0.9
    c0 = V((hx, cy + 0.006, top_z - 0.062))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=1, location=c0)
    cap = bpy.context.object; cap.name = 'HatCap'; cap.scale = (rx + 0.012, ry + 0.014, 0.075)
    bpy.ops.object.transform_apply(scale=True)
    bmx = bmesh.new(); bmx.from_mesh(cap.data)
    bmesh.ops.delete(bmx, geom=[v for v in bmx.verts if v.co.z < -0.03], context='VERTS'); bmx.to_mesh(cap.data); bmx.free()
    bpy.ops.object.shade_smooth(); cap.data.materials.append(black)
    s = cap.modifiers.new('thick', 'SOLIDIFY'); s.thickness = -0.012
    band = tube('HatBand', [c0 + V(((rx + 0.014) * math.cos(t), (ry + 0.016) * math.sin(t), -0.026))
                            for t in [k * math.pi / 6 for k in range(12)]], [0.012] * 12, red)
    band.data.splines[0].use_cyclic_u = True
    base = c0 + V((0, 0, 0.04))
    side = [V((0.05, 0.0, 0.0)), V((0.12, 0.0, 0.07)), V((0.21, 0.005, 0.06)), V((0.27, 0.01, -0.03)), V((0.285, 0.012, -0.11))]
    back = [V((0.0, 0.05, 0.0)), V((0.0, 0.12, 0.08)), V((0.0, 0.2, 0.05)), V((0.0, 0.25, -0.04)), V((0.0, 0.265, -0.12))]
    radii = [0.066, 0.053, 0.035, 0.018, 0.008]
    for pts, sx, mat in ((side, 1, red), (side, -1, black), (back, 1, red)):
        p = [base + V((q.x * sx, q.y, q.z)) for q in pts]
        to_head(tube('Horn', p, radii, mat))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.022, location=p[-1] + V((0, 0, -0.018)))
        bell = bpy.context.object; bell.name = 'Bell'; bell.data.materials.append(gold); bpy.ops.object.shade_smooth()
        to_head(bell)
    to_head(cap); to_head(band)

if 'glasses' in acc:
    frame = mat_basic('glasses', spec.get('glasses_rgb', (0.03, 0.03, 0.035)), 0.35)
    eye_l = V((0.032, nose.y + 0.022, nose.z + 0.03)) if True else None
    for sx in (1, -1):
        c = V((0.033 * sx, nose.y + 0.026, nose.z + 0.028))
        pts = [c + V((0.024 * math.cos(t), 0, 0.017 * math.sin(t))) for t in [k * math.pi / 5 for k in range(10)]]
        r = tube('Rim', pts, [0.0028] * 10, frame); r.data.splines[0].use_cyclic_u = True; to_head(r)
        temple = tube('Temple', [c + V((0.024 * sx, 0, 0.004)), c + V((0.042 * sx, 0.05, 0.006)), c + V((0.044 * sx, 0.1, -0.012))],
                      [0.0022] * 3, frame); to_head(temple)
    br = tube('Bridge', [V((0.01, nose.y + 0.024, nose.z + 0.034)), V((0, nose.y + 0.02, nose.z + 0.038)),
                         V((-0.01, nose.y + 0.024, nose.z + 0.034))], [0.0024] * 3, frame); to_head(br)

if 'cap' in acc:  # baseball cap, worn backwards
    capm = fabric('cap', spec.get('cap_rgb', (0.75, 0.1, 0.12)), weave=900)
    c0 = V((0, cy + 0.004, top_z - 0.055))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=1, location=c0)
    cp = bpy.context.object; cp.name = 'Cap'; cp.scale = (rx + 0.01, ry + 0.012, 0.075)
    bpy.ops.object.transform_apply(scale=True)
    bmx = bmesh.new(); bmx.from_mesh(cp.data)
    bmesh.ops.delete(bmx, geom=[v for v in bmx.verts if v.co.z < -0.005], context='VERTS'); bmx.to_mesh(cp.data); bmx.free()
    bpy.ops.object.shade_smooth(); cp.data.materials.append(capm)
    s_ = cp.modifiers.new('thick', 'SOLIDIFY'); s_.thickness = -0.008
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.08, depth=0.008, location=c0 + V((0, ry + 0.05, 0.0)))
    br = bpy.context.object; br.name = 'Brim'; br.scale = (0.85, 1.0, 1); br.rotation_euler = (math.radians(-12), 0, 0)
    bmx = bmesh.new(); bmx.from_mesh(br.data)
    bmesh.ops.delete(bmx, geom=[v for v in bmx.verts if v.co.y < -0.02], context='VERTS'); bmx.to_mesh(br.data); bmx.free()
    br.data.materials.append(capm)
    to_head(cp); to_head(br)

if 'chain' in acc:
    gold = mat_basic('chain_gold', (0.85, 0.65, 0.25), 0.2); gold.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 1
    nz = neck_z - 0.02
    pts = [V((0.075 * math.sin(t), -0.035 - 0.06 * math.cos(t) + 0.02, nz - 0.07 * math.cos(t) ** 2)) for t in
           [k * math.pi / 8 - math.pi / 2 for k in range(9)]]
    c = tube('Chain', pts, [0.005] * 9, gold); m = c.matrix_world.copy(); c.parent = rig; c.parent_type = 'BONE'
    c.parent_bone = 'spine_03'; c.matrix_world = m

# the shirt print: a decal shrink-wrapped onto the top's chest
if spec.get('print') and 'top' in pieces:
    img = spec['print'] if os.path.isabs(spec['print']) else os.path.join(ASSETS, 'prints', spec['print'] + '.png')
    chest_z = B['spine_03'][0].z + 0.04
    tv = [pieces['top'].matrix_world @ v.co for v in pieces['top'].data.vertices]
    band_v = [v for v in tv if abs(v.z - chest_z) < 0.03 and abs(v.x) < 0.1]
    fy = min(v.y for v in band_v) if band_v else nose.y
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, fy - 0.01, chest_z))
    pl = bpy.context.object; pl.name = 'Print'; pl.rotation_euler = (math.pi / 2, 0, 0)
    pl.scale = (*spec.get('print_size', [0.17, 0.2]), 1)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=10); bpy.ops.object.mode_set(mode='OBJECT')
    pm = bpy.data.materials.new('print'); pm.use_nodes = True
    pb = pm.node_tree.nodes['Principled BSDF']; tx = image_node(pm.node_tree, img)
    pm.node_tree.links.new(tx.outputs['Color'], pb.inputs['Base Color']); pm.node_tree.links.new(tx.outputs['Alpha'], pb.inputs['Alpha'])
    pb.inputs['Roughness'].default_value = 0.85
    pl.data.materials.append(pm)
    sw = pl.modifiers.new('wrap', 'SHRINKWRAP'); sw.target = pieces['top']; sw.offset = 0.0025; sw.wrap_method = 'PROJECT'
    sw.use_project_y = True; sw.use_negative_direction = True; sw.use_positive_direction = True
    m = pl.matrix_world.copy(); pl.parent = rig; pl.parent_type = 'BONE'; pl.parent_bone = 'spine_03'; pl.matrix_world = m

h = spec.get('height', 1.0)
rig.scale = (h, h, h)  # last: every accessory above was placed in unscaled rest space
bpy.context.scene['lp'] = {'id': cid, 'nose': list(nose), 'lip_z': lip_z, 'top': top_z, 'female': female}
bpy.ops.wm.save_as_mainfile(filepath=out_file)
print('BUILT', cid, out_file)
