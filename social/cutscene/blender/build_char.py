# Builds one character as a .blend from cast.json, using MakeHuman (MPFB2) bodies, clothes and hair.
# Run: blender -b --factory-startup -P build_char.py -- <cast.json> <id> <out.blend> <assets_dir>
import bpy, sys, json, os, math, mathutils

argv = sys.argv[sys.argv.index('--') + 1:]
cast_file, cid, out_file, assets = argv
spec = json.load(open(cast_file))[cid]

bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.faceservice import FaceService

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)

D = os.path.join(assets, 'mhdata')
info = HumanService._create_default_human_info_dict()
ph = TargetService.get_default_macro_info_dict()
p = dict(spec['phenotype'])
race = {k: p.pop(k) for k in ('caucasian', 'african', 'asian') if k in p}
ph.update(p)
if race:
    ph['race'].update(race)
info['phenotype'] = ph
info['targets'] = [{'target': t, 'value': v} for t, v in spec.get('targets', [])]
info['eyes'] = 'high-poly/high-poly.mhclo'
info['eyebrows'] = spec.get('eyebrows', 'eyebrow001/eyebrow001.mhclo')
info['eyelashes'] = 'eyelashes01/eyelashes01.mhclo'
info['teeth'] = 'teeth_base/teeth_base.mhclo'
info['tongue'] = 'tongue01/tongue01.mhclo'
info['hair'] = spec.get('hair', '')  # hair stays under the jester hat: a bare scalp under the band read as a bowl on a bald head
info['skin_mhmat'] = spec['skin']
info['skin_material_type'] = 'MAKESKIN'
info['clothes'] = [c[0] for c in spec.get('clothes', [])]
info['rig'] = 'game_engine'
s = HumanService.get_default_deserialization_settings()
s['subdiv_levels'] = 0
bm = HumanService.deserialize_from_dict(info, s)
FaceService.load_targets(bm, load_microsoft_visemes=False, load_meta_visemes=True, load_arkit_faceunits=True)
FaceService.interpolate_targets(bm)
bm.name = 'Body'
rig = bm.parent if bm.parent and bm.parent.type == 'ARMATURE' else next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None)


def aim_bone(pb, target):
    """Turn a pose bone (about its head) so it points along target (armature space)."""
    bpy.context.view_layer.update()
    M = pb.matrix.copy(); head = M.translation.copy()
    cur = (pb.tail - pb.head).normalized()
    R = cur.rotation_difference(mathutils.Vector(target).normalized()).to_matrix().to_4x4()
    pb.matrix = mathutils.Matrix.Translation(head) @ R @ mathutils.Matrix.Translation(-head) @ M
    bpy.context.view_layer.update()


if rig:
    # relaxed standing pose instead of the A-pose: arms hang by the sides, elbows a little bent
    P = rig.pose.bones
    for sx, s_ in ((1, 'l'), (-1, 'r')):
        if f'upperarm_{s_}' in P:
            aim_bone(P[f'upperarm_{s_}'], (0.16 * sx, 0.03, -1.0))
            aim_bone(P[f'lowerarm_{s_}'], (0.07 * sx, -0.32, -1.0))
            aim_bone(P[f'hand_{s_}'], (0.02 * sx, -0.25, -1.0))
    bpy.context.view_layer.update()


def tint(obj, rgb, hair=False, region=None):
    """Recolour a MakeHuman texture: flat colour with the cloth's folds; region='top' recolours only the shirt part of a shirt+jeans atlas."""
    for slot in obj.material_slots:
        m = slot.material
        if not m:
            continue
        imgs = [] if not m.use_nodes else [n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
        diff = next((i for i in imgs if 'diffuse' in i.name.lower() or 'diffuse' in i.filepath.lower()), imgs[0] if imgs else None)
        nrm = next((i for i in imgs if 'normal' in i.name.lower() or 'normal' in i.filepath.lower()), None)
        new = bpy.data.materials.new(m.name + '_tint'); new.use_nodes = True
        nt = new.node_tree; b = nt.nodes['Principled BSDF']
        b.inputs['Roughness'].default_value = 0.85
        if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = 0.15
        if hair: new.blend_method = 'HASHED' if hasattr(new, 'blend_method') else None
        col = (*rgb, 1)
        if diff:
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = diff
            bw = nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(t.outputs['Color'], bw.inputs['Color'])
            # keep only soft shading from the texture (folds), flatten logos: value -> 0.75..1.05 range
            mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 0.35 if hair else 0.9; mr.inputs['To Max'].default_value = 1.3 if hair else 1.03  # flatten the stock shirt logos
            nt.links.new(bw.outputs['Val'], mr.inputs['Value'])
            mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1
            mix.inputs['A'].default_value = col; nt.links.new(mr.outputs['Result'], mix.inputs['B'])
            out = mix.outputs['Result']
            if region:  # recolour only these UV rectangles of the atlas (the shirt); jeans keep their own colour
                rects = {'top': [[0, 0.58, 1, 1]], 'top+sleeves': [[0, 0.58, 1, 1], [0.855, 0, 1, 1]],
                         'female-tee': [[0, 0.58, 1, 1], [0.72, 0.08, 1, 0.38]]}.get(region, region)
                uv = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs['UV'], sx.inputs['Vector'])

                def cmp(sock, op, val):
                    n = nt.nodes.new('ShaderNodeMath'); n.operation = op; n.inputs[1].default_value = val; nt.links.new(sock, n.inputs[0]); return n.outputs[0]

                def both(a_, b_, op='MULTIPLY'):
                    n = nt.nodes.new('ShaderNodeMath'); n.operation = op; nt.links.new(a_, n.inputs[0]); nt.links.new(b_, n.inputs[1]); return n.outputs[0]
                mask = None
                for u0, v0, u1, v1 in rects:
                    r = both(both(cmp(sx.outputs['X'], 'GREATER_THAN', u0 - 1e-4), cmp(sx.outputs['X'], 'LESS_THAN', u1 + 1e-4)),
                             both(cmp(sx.outputs['Y'], 'GREATER_THAN', v0 - 1e-4), cmp(sx.outputs['Y'], 'LESS_THAN', v1 + 1e-4)))
                    mask = r if mask is None else both(mask, r, 'MAXIMUM')
                sel = nt.nodes.new('ShaderNodeMix'); sel.data_type = 'RGBA'
                nt.links.new(mask, sel.inputs['Factor']); nt.links.new(t.outputs['Color'], sel.inputs['A']); nt.links.new(out, sel.inputs['B'])
                out = sel.outputs['Result']
            nt.links.new(out, b.inputs['Base Color'])
            # keep the texture's cut-outs only where they matter (hair strands, see-through lenses); blended, not dithered
            if hair or 'glass' in m.name.lower():
                nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
            if hasattr(new, 'surface_render_method') and (hair or 'glass' in m.name.lower()):
                new.surface_render_method = 'BLENDED'
        else:
            b.inputs['Base Color'].default_value = col
        if nrm:
            tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nrm; tn.image.colorspace_settings.name = 'Non-Color'
            nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
        slot.material = new
    return

def _old_tint(obj, rgb):
    for slot in obj.material_slots:
        m = slot.material
        if not m or not m.use_nodes:
            continue
        nt = m.node_tree
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf:
            continue
        inp = bsdf.inputs['Base Color']
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        mix.inputs['B'].default_value = (*rgb, 1)
        if inp.links:
            src = inp.links[0].from_socket
            nt.links.new(src, mix.inputs['A'])
        else:
            mix.inputs['A'].default_value = inp.default_value
        nt.links.new(mix.outputs['Result'], inp)
        if 'Roughness' in bsdf.inputs:
            bsdf.inputs['Roughness'].default_value = 0.75


def image_mat(name, path, rough=0.4):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(path)
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    if 'Alpha' in tex.outputs and path.endswith('.png'):
        nt.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
    bsdf.inputs['Roughness'].default_value = rough
    return m


def solid_mat(name, rgb, rough=0.5, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m


children = [o for o in bpy.data.objects if o.parent == bm or o.name.startswith('Human.')]
clothes_tints = {os.path.basename(c[0]).split('.')[0]: c[1:] for c in spec.get('clothes', [])}
for o in children:
    low = o.name.lower()
    if 'high-poly' in low or 'low-poly' in low:  # eyes: real iris texture
        eye_png = os.path.join(D, 'eyes', 'materials', spec.get('eyes', 'brown') + '_eye.png')
        o.data.materials.clear(); o.data.materials.append(image_mat('eyes', eye_png, 0.15))
    for key, extra in clothes_tints.items():
        rgb = extra[0] if extra else None
        if key.lower() in low and rgb:
            tint(o, rgb, region=extra[1] if len(extra) > 1 else None)
    if spec.get('hair') and os.path.basename(spec['hair']).split('.')[0] in low:
        if spec.get('hair_tint'):
            tint(o, spec['hair_tint'], hair=True)
        o.visible_shadow = False  # the hair shell's shadow cut a hard dark band across the face
    if 'teeth' in low:
        tint(o, (0.92, 0.9, 0.84))  # the stock teeth texture reads as braces at this size
    if 'glasses' in low or 'eyebrow' in low or 'eyelash' in low:
        o.visible_shadow = False

# Skin: the stock body material wires the texture's alpha in, and EEVEE dithers it into grain on arms and face
for m in bm.data.materials:
    if m and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED' and n.inputs['Alpha'].is_linked:
                for l in list(n.inputs['Alpha'].links):
                    m.node_tree.links.remove(l)
                n.inputs['Alpha'].default_value = 1.0
        m.surface_render_method = 'DITHERED'

# Head geometry facts for the hat, the print and the camera
mw = bm.matrix_world
dg = bpy.context.evaluated_depsgraph_get()
ev = bm.evaluated_get(dg); em = ev.to_mesh()
vs = [mw @ v.co for v in em.vertices]  # evaluated: shape keys applied, helper geometry masked out
top = max(v.z for v in vs)
head_vs = [v for v in vs if v.z > top - 0.24]
hx = sum(v.x for v in head_vs) / len(head_vs); hy = sum(v.y for v in head_vs) / len(head_vs)
front_y = min(v.y for v in head_vs)  # face points to -Y
bpy.context.scene['head'] = [hx, hy, top - 0.12]
bpy.context.scene['face_front_y'] = front_y

def fabric(m):
    """Felt: fine fibre bump and a soft sheen, so the hat reads as cloth, not plastic."""
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 900; n.inputs['Detail'].default_value = 6
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.25
    nt.links.new(n.outputs['Fac'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    for nm, v in (('Sheen Weight', 0.35), ('Sheen Roughness', 0.6), ('Specular IOR Level', 0.08)):
        if nm in b.inputs:
            b.inputs[nm].default_value = v
    return m


def tube(name, pts, radii, mat, res=6):
    """A smooth tapered tube along a bezier through pts (padded fabric look)."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = res
    cu.resolution_u = 16; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, p, r in zip(sp.bezier_points, pts, radii):
        bp.co = p; bp.radius = r; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    return ob


if spec.get('jester_hat'):
    # Cloth jester hat: a snug coif over the skull and three soft tapered horns that flop outward, bells on the tips.
    V = mathutils.Vector
    black = fabric(solid_mat('hat_black', (0.02, 0.02, 0.022), 0.85))
    red = fabric(solid_mat('hat_red', (0.42, 0.01, 0.03), 0.8))
    gold = solid_mat('bell_gold', (0.8, 0.6, 0.25), 0.25, 0.9)
    skull = [v for v in vs if v.z > top - 0.1]
    ys = [v.y for v in skull]; xs = [v.x for v in skull]
    cy = (min(ys) + max(ys)) / 2; rx = (max(xs) - min(xs)) / 2; ry = (max(ys) - min(ys)) / 2
    c0 = V((hx, cy + 0.008, top - 0.075))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1, location=c0)
    cap = bpy.context.object; cap.name = 'HatCap'
    cap.scale = (rx + 0.022, ry + 0.024, 0.1)
    bpy.ops.object.shade_smooth(); cap.data.materials.append(black)
    # cut the lower half away so the coif ends at the band
    bm_ = cap.data
    import bmesh
    bmx = bmesh.new(); bmx.from_mesh(bm_)
    bmesh.ops.delete(bmx, geom=[v for v in bmx.verts if v.co.z < -0.05], context='VERTS'); bmx.to_mesh(bm_); bmx.free()
    sol = cap.modifiers.new('thick', 'SOLIDIFY'); sol.thickness = -0.04
    # band
    band = tube('HatBand', [c0 + V(((rx + 0.024) * math.cos(t), (ry + 0.026) * math.sin(t), -0.003)) for t in [i * math.pi / 6 for i in range(12)]], [0.011] * 12, red)
    band.data.splines[0].use_cyclic_u = True
    # points: the classic fool's cap. Each point is wide where it leaves the head (a third of the cap), rises a little,
    # then flops OUT and DOWN past the ears with a bell on the tip, red and black alternating. Thin upright horns read
    # as bunny ears or a devil helmet (judges, round 5), so the points are fat, soft and drooping.
    base = c0 + V((0, 0, 0.035))
    side = [V((0.05, 0.0, 0.0)), V((0.12, 0.0, 0.07)), V((0.21, 0.005, 0.06)), V((0.27, 0.01, -0.03)), V((0.285, 0.012, -0.11))]
    back = [V((0.0, 0.05, 0.0)), V((0.0, 0.12, 0.08)), V((0.0, 0.2, 0.05)), V((0.0, 0.25, -0.04)), V((0.0, 0.265, -0.12))]
    radii = [0.068, 0.055, 0.036, 0.018, 0.007]
    for pts, sx, mat in ((side, 1, red), (side, -1, black), (back, 1, red)):
        p = [base + V((q.x * sx, q.y, q.z)) for q in pts]
        tube('Horn', p, radii, mat)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.022, location=p[-1] + V((0, 0, -0.018)))
        bell = bpy.context.object; bell.data.materials.append(gold); bpy.ops.object.shade_smooth()

if spec.get('prop') == 'chart':
    # the rater's chart: a printed board held at the chest
    img = os.path.join(assets, 'prints', 'chart.png')
    bpy.ops.mesh.primitive_plane_add(size=1, location=(hx + 0.06, front_y - 0.16, top - 0.5))
    pl = bpy.context.object; pl.name = 'Chart'; pl.rotation_euler = (math.radians(80), 0, math.radians(-12)); pl.scale = (0.3, 0.22, 1)
    pl.data.materials.append(image_mat('chart', img, 0.6))
    sol = pl.modifiers.new('board', 'SOLIDIFY'); sol.thickness = 0.006

if spec.get('print'):
    # the shirt print as a decal hugging the chest
    shirt = next((o for o in children if any(k.lower() in o.name.lower() for k in clothes_tints if 'glass' not in k)), None)
    chest_z = top - 0.42
    so = shirt.evaluated_get(dg) if shirt else ev
    sv = [so.matrix_world @ v.co for v in so.to_mesh().vertices]
    band_vs = [v for v in sv if abs(v.z - chest_z) < 0.03 and abs(v.x - hx) < 0.12]
    fy = min(v.y for v in band_vs) if band_vs else front_y - 0.06
    bpy.ops.mesh.primitive_plane_add(size=1, location=(hx, fy - 0.004, chest_z))
    pl = bpy.context.object; pl.name = 'Print'; pl.rotation_euler = (math.pi / 2, 0, 0); pl.scale = (*spec.get('print_size', [0.17, 0.2]), 1)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=10); bpy.ops.object.mode_set(mode='OBJECT')
    img = spec['print'] if os.path.isabs(spec['print']) else os.path.join(assets, 'prints', spec['print'] + '.png')
    pm = image_mat('print', img, 0.8); pm.blend_method = 'CLIP' if hasattr(pm, 'blend_method') else None
    pl.data.materials.append(pm)
    if shirt:
        sw = pl.modifiers.new('wrap', 'SHRINKWRAP'); sw.target = shirt; sw.offset = 0.003; sw.wrap_method = 'PROJECT'
        sw.use_project_y = True; sw.use_negative_direction = True; sw.use_positive_direction = True

# everything we added rides with the body (sway, turns)
for o in bpy.data.objects:
    if o.name.split('.')[0] in ('HatCap', 'HatBand', 'Horn', 'Sphere', 'Print', 'Chart') and o.parent is None:
        bone = 'head' if o.name.split('.')[0] != 'Print' else 'spine_03'
        if rig and bone in rig.data.bones:
            mw = o.matrix_world.copy()
            o.parent = rig; o.parent_type = 'BONE'; o.parent_bone = bone
            o.matrix_world = mw
        else:
            o.parent = bm; o.matrix_parent_inverse = bm.matrix_world.inverted()
bpy.ops.wm.save_as_mainfile(filepath=out_file)
print('BUILT', cid, out_file, 'head', bpy.context.scene['head'])
