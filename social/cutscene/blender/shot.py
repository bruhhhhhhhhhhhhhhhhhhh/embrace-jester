# Renders one shot: the speaker's character .blend, the set (HDRI + props), anyone else in frame, a camera, lip-sync and expressions.
# Run: blender -b <char.blend> -P shot.py -- <job.json>
# job: { hdri, hdri_rot, frames, fps, out_dir, res:[w,h], kind: single|ots|two|chest|prop, close, side, yaw, expr,
#        speaking, cues:[{start,end,value}], voice_offset, mouth, others:[{blend, pos:[x,y], yaw}], props:[{type, pos, yaw}],
#        focus_prop, board:{image}, samples, still:[frame] }
# World layout: the speaker stands at the origin facing -Y. Everyone else is placed around him by make.py.
import bpy, sys, json, math, mathutils, random

V = mathutils.Vector
job = json.load(open(sys.argv[sys.argv.index('--') + 1:][0]))
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
sc = bpy.context.scene
fps = job.get('fps', 24)
sc.render.fps = fps
sc.frame_start = 1; sc.frame_end = job['frames']
F = job['frames']
rnd = random.Random(job.get('seed', 1))
body = bpy.data.objects['Body']
rig = next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None)
keys = body.data.shape_keys.key_blocks
hx, hy, hz = sc['head']
kind = job.get('kind', 'single')
own = list(bpy.data.objects)  # the speaker and everything built with him
side = job.get('side', 1)


def mat(name, rgb, rough=0.5, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m


def add(prim, loc, scale, m, **kw):
    getattr(bpy.ops.mesh, 'primitive_' + prim + '_add')(location=loc, **kw)
    o = bpy.context.object; o.scale = scale; o.data.materials.append(m)
    return o


# ---------- set: HDRI lights the faces and is the background ----------
w = bpy.data.worlds.new('set'); sc.world = w; w.use_nodes = True
nt = w.node_tree; bg = nt.nodes['Background']
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(job['hdri'])
mapn = nt.nodes.new('ShaderNodeMapping'); coord = nt.nodes.new('ShaderNodeTexCoord')
mapn.inputs['Rotation'].default_value = (0, 0, math.radians(job.get('hdri_rot', 0)))
nt.links.new(coord.outputs['Generated'], mapn.inputs['Vector']); nt.links.new(mapn.outputs['Vector'], env.inputs['Vector'])
nt.links.new(env.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = job.get('hdri_strength', 0.8)

# ---------- the speaker turns a little toward whoever he talks to ----------
mover = rig or body
yaw0 = math.radians(job.get('yaw', 0))
for f in range(1, F + 1, 12):  # idle sway so he is never frozen
    mover.rotation_euler = (0, 0, yaw0 + math.radians(rnd.uniform(-1.2, 1.2)))
    mover.keyframe_insert('rotation_euler', frame=f)

# ---------- everyone else in frame (two-shots, over-the-shoulder) ----------
others = []
for k, o in enumerate(job.get('others', [])):
    with bpy.data.libraries.load(o['blend'], link=False) as (src, dst):
        dst.objects = list(src.objects)
    objs = [x for x in dst.objects if x is not None]
    col = bpy.data.collections.new(f'other{k}'); sc.collection.children.link(col)
    for x in objs:
        col.objects.link(x)
    roots = [x for x in objs if x.parent is None and x.type in ('ARMATURE', 'MESH', 'EMPTY')]
    for r in roots:
        r.location = (o['pos'][0], o['pos'][1], 0); r.rotation_euler = (0, 0, math.radians(o.get('yaw', 180)))
    ob = next((x for x in objs if x.name.startswith('Body')), None)
    if ob and ob.data.shape_keys:  # a calm face, blinking now and then
        kb = ob.data.shape_keys.key_blocks
        for n, v in (('mouthSmileLeft', 0.15), ('mouthSmileRight', 0.1)):
            if n in kb:
                kb[n].value = v
        f = rnd.randint(10, 40)
        while f < F - 3:
            for n in ('eyeBlinkLeft', 'eyeBlinkRight'):
                if n in kb:
                    for ff, vv in ((f - 1, 0), (f + 1, 1), (f + 3, 0)):
                        kb[n].value = vv; kb[n].keyframe_insert('value', frame=ff)
            f += rnd.randint(50, 90)
    # the listener reacts: a nod or two while the other one talks, and his face changes if the script asks
    arm = next((x for x in objs if x.type == 'ARMATURE'), None)
    if arm and 'head' in arm.pose.bones:
        hb2 = arm.pose.bones['head']; hb2.rotation_mode = 'XYZ'
        t = rnd.randint(max(2, int(F * 0.2)), max(3, int(F * 0.55)))
        nods = ((1, 0), (t, 0), (t + 4, -7), (t + 9, 1), (t + 13, -4), (t + 18, 0)) if o.get('react', 'nod') == 'nod' else \
               ((1, 0), (t, 0), (t + 3, 4), (t + 30, 3))   # a pull-back for shock
        tilt = rnd.uniform(-3, 3)
        for ff, ang in nods:
            if ff <= F:
                hb2.rotation_euler = (math.radians(ang), math.radians(tilt), 0); hb2.keyframe_insert('rotation_euler', frame=ff)
    if ob and ob.data.shape_keys and o.get('react') in ('shock', 'smug', 'sad', 'angry', 'disgust'):
        kb = ob.data.shape_keys.key_blocks
        R = {'shock': {'browInnerUp': 0.8, 'eyeWideLeft': 0.6, 'eyeWideRight': 0.6, 'jawOpen': 0.15},
             'smug': {'mouthSmileLeft': 0.5, 'mouthSmileRight': 0.2, 'eyeSquintLeft': 0.2, 'eyeSquintRight': 0.2},
             'sad': {'browInnerUp': 0.6, 'mouthFrownLeft': 0.4, 'mouthFrownRight': 0.4},
             'angry': {'browDownLeft': 0.7, 'browDownRight': 0.7, 'mouthFrownLeft': 0.3, 'mouthFrownRight': 0.3},
             'disgust': {'noseSneerLeft': 0.5, 'noseSneerRight': 0.5, 'browDownLeft': 0.4, 'browDownRight': 0.4}}[o['react']]
        t2 = max(2, int(F * 0.35))
        for n, v in R.items():
            if n in kb:
                kb[n].value = 0; kb[n].keyframe_insert('value', frame=t2 - 3)
                kb[n].value = v; kb[n].keyframe_insert('value', frame=t2 + 3)
    bpy.context.view_layer.update()
    if ob:
        top = max((ob.matrix_world @ v.co).z for v in ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh().vertices)
        others.append({'pos': V((o['pos'][0], o['pos'][1], top - 0.12)), 'yaw': o.get('yaw', 180)})

# ---------- props from the script ----------
props = []
for p in job.get('props', []):
    x, y = p['pos']; t = p['type']
    made = []
    if t == 'fridge':
        white = mat('fridge', (0.86, 0.86, 0.84), 0.25)
        made.append(add('cube', (x, y, 0.92), (0.36, 0.34, 0.92), white))
        made.append(add('cube', (x, y - 0.345, 1.24), (0.355, 0.006, 0.006), mat('seam', (0.1, 0.1, 0.1), 0.5)))
        made.append(add('cylinder', (x + 0.27, y - 0.37, 1.45), (0.012, 0.012, 0.16), mat('handle', (0.7, 0.7, 0.72), 0.2, 1.0)))
        made.append(add('cylinder', (x + 0.27, y - 0.37, 0.95), (0.012, 0.012, 0.2), mat('handle2', (0.7, 0.7, 0.72), 0.2, 1.0)))
        for i, c in enumerate(((0.8, 0.1, 0.1), (0.1, 0.3, 0.8), (0.9, 0.7, 0.1))):
            made.append(add('cube', (x - 0.15 + i * 0.1, y - 0.35, 1.6 - i * 0.07), (0.03, 0.006, 0.03), mat(f'magnet{i}', c, 0.4)))
        p['center'] = V((x, y, 1.25)); p['size'] = 1.9
    elif t == 'rope':
        brass = mat('brass', (0.75, 0.55, 0.2), 0.25, 1.0); velvet = mat('velvet', (0.45, 0.01, 0.04), 0.8)
        for dx in (-0.6, 0.6):
            made.append(add('cylinder', (x + dx, y, 0.48), (0.03, 0.03, 0.48), brass))
            made.append(add('uv_sphere', (x + dx, y, 0.98), (0.05, 0.05, 0.05), brass))
        cu = bpy.data.curves.new('rope', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.022; cu.bevel_resolution = 4
        sp = cu.splines.new('BEZIER'); sp.bezier_points.add(2)
        for bp, q in zip(sp.bezier_points, ((x - 0.6, y, 0.92), (x, y, 0.72), (x + 0.6, y, 0.92))):
            bp.co = q; bp.handle_left_type = bp.handle_right_type = 'AUTO'
        ro = bpy.data.objects.new('rope', cu); sc.collection.objects.link(ro); cu.materials.append(velvet); made.append(ro)
        p['center'] = V((x, y, 0.85)); p['size'] = 1.4
    elif t == 'speaker':
        # he carries them: the speaker by its handle in one hand, a bag of ice in the other (IK on the forearms)
        sg = 1 if x >= 0 else -1
        sx, ix, yy = 0.27 * sg, -0.27 * sg, 0.02
        made.append(add('cube', (sx, yy, 0.6), (0.11, 0.09, 0.17), mat('spk', (0.03, 0.03, 0.03), 0.6)))
        for dz, rr in ((0.07, 0.055), (-0.07, 0.08)):
            made.append(add('cylinder', (sx, yy - 0.091, 0.6 + dz), (rr, rr, 0.005), mat('cone', (0.12, 0.12, 0.12), 0.4), rotation=(math.pi / 2, 0, 0)))
        made.append(add('cube', (sx, yy, 0.8), (0.07, 0.012, 0.012), mat('handle', (0.05, 0.05, 0.05), 0.5)))
        ice = mat('ice', (0.82, 0.9, 1.0), 0.38)
        bi = ice.node_tree.nodes['Principled BSDF']
        if 'Transmission Weight' in bi.inputs:
            bi.inputs['Transmission Weight'].default_value = 0.3
        # two bags of ice that read as ICE at a glance: a squarish clear bag, cubes showing, a big blue 'ICE' label
        cube_m = mat('icecube', (0.9, 0.95, 1.0), 0.15)
        for dxb, dyb in ((0.0, 0.0), (-0.09 * sg, 0.07)):
            bag = add('cube', (ix + dxb, yy + dyb, 0.62), (0.1, 0.065, 0.14), ice)
            bv = bag.modifiers.new('soft', 'BEVEL'); bv.width = 0.035; bv.segments = 3
            made.append(bag)
            for k3 in range(6):
                made.append(add('cube', (ix + dxb + 0.05 * ((k3 % 3) - 1), yy + dyb - 0.062, 0.52 + 0.05 * (k3 // 3)), (0.022, 0.006, 0.022), cube_m,
                                rotation=(0, 0.3 * k3, 0)))
        made.append(add('cylinder', (ix, yy, 0.79), (0.02, 0.02, 0.03), mat('knot', (0.75, 0.85, 1.0), 0.2)))
        made.append(add('cube', (ix, yy - 0.068, 0.68), (0.085, 0.003, 0.045), mat('label', (0.95, 0.95, 0.97), 0.4)))  # white party-ice label, blue lower-case words
        tc = bpy.data.curves.new('icetext', 'FONT'); tc.body = 'party\nice'; tc.align_x = 'CENTER'; tc.align_y = 'CENTER'; tc.size = 0.04
        to = bpy.data.objects.new('icetext', tc); sc.collection.objects.link(to)
        to.location = (ix, yy - 0.0725, 0.678); to.rotation_euler = (math.pi / 2, 0, 0)
        tc.materials.append(mat('icetextm', (0.1, 0.35, 0.85), 0.4)); made.append(to)
        if rig and 'lowerarm_l' in rig.pose.bones:
            for hx_, bone in ((sx, 'lowerarm_l' if sx > 0 else 'lowerarm_r'), (ix, 'lowerarm_l' if ix > 0 else 'lowerarm_r')):
                tgt = bpy.data.objects.new('carry_' + bone, None); sc.collection.objects.link(tgt); tgt.location = (hx_, yy, 0.88)
                c = rig.pose.bones[bone].constraints.new('IK'); c.target = tgt; c.chain_count = 2
        p['center'] = V((0, yy, 0.75)); p['size'] = 1.0
    elif t == 'plant':
        made.append(add('cylinder', (x, y, 0.2), (0.16, 0.16, 0.2), mat('pot', (0.55, 0.3, 0.2), 0.7)))
        leaf = mat('leaf', (0.08, 0.3, 0.08), 0.6)
        for k2 in range(9):
            a = k2 * 2.4
            made.append(add('uv_sphere', (x + 0.15 * math.cos(a), y + 0.15 * math.sin(a), 0.6 + 0.08 * (k2 % 3)), (0.05, 0.13, 0.3), leaf))
        p['center'] = V((x, y, 0.6)); p['size'] = 1.0
    p['made'] = made
    props.append(p)

# ---------- a walk: he crosses the frame toward camera (waist-up, so a glide with a step bob reads as walking) ----------
walk_from = walk_to = None
if kind == 'walk' and rig:
    # what he carries moves with him: the same offsets keyed on each object (parenting to the scaled rig misplaced them)
    carried = [o for p in props if p['type'] == 'speaker' for o in p.get('made', [])]
    carried += [o for o in bpy.data.objects if o.name.startswith('carry_')]
    base = {o.name: o.location.copy() for o in carried}
    walk_from, walk_to = V((0.1 * side, 0.9, 0)), V((-0.05 * side, -0.6, 0))
    steps = job.get('steps', 1.8)  # per second
    for f in range(1, F + 1, 2):
        u = (f - 1) / max(1, F - 1)
        ph = (f - 1) / fps * steps * math.pi
        off = walk_from.lerp(walk_to, u) + V((0.012 * math.sin(ph), 0, 0.022 * abs(math.sin(ph))))
        rig.location = off; rig.keyframe_insert('location', frame=f)
        rig.rotation_euler = (0, 0, yaw0 + math.radians(2.5 * math.sin(ph)))
        rig.keyframe_insert('rotation_euler', frame=f)
        for o in carried:
            o.location = base[o.name] + off; o.keyframe_insert('location', frame=f)
    # legs: a real step cycle (thigh swings, knee bends on the swing leg), so a full-body walk reads as walking
    lw = job.get('leg_swing', 24)
    for b, ph0 in (('thigh_l', 0.0), ('thigh_r', math.pi)):
        if b in rig.pose.bones:
            th = rig.pose.bones[b]; th.rotation_mode = 'XYZ'; tb = th.rotation_euler.copy()
            ca = rig.pose.bones.get(b.replace('thigh', 'calf'))
            if ca:
                ca.rotation_mode = 'XYZ'; cb = ca.rotation_euler.copy()
            for f in range(1, F + 1):
                ph = (f - 1) / fps * steps * math.pi + ph0
                sw = math.radians(lw * math.sin(ph)); ax = job.get('leg_axis', 'x')
                th.rotation_euler = (tb.x + (sw if ax == 'x' else 0), tb.y + (sw if ax == 'y' else 0), tb.z + (sw if ax == 'z' else 0))
                th.keyframe_insert('rotation_euler', frame=f)
                if ca:
                    bend = max(0.0, math.cos(ph)) * math.radians(lw * 1.6)  # the leg coming forward folds at the knee
                    ca.rotation_euler = (cb.x + bend, cb.y, cb.z); ca.keyframe_insert('rotation_euler', frame=f)
    for b, sgn in (('upperarm_l', 1), ('upperarm_r', -1)):  # arm swing
        if b in rig.pose.bones and not any(c.type == 'IK' for c in rig.pose.bones[b.replace('upper', 'lower')].constraints):
            pb = rig.pose.bones[b]; pb.rotation_mode = 'XYZ'; base = pb.rotation_euler.copy()
            for f in range(1, F + 1, 3):
                ph = (f - 1) / fps * steps * math.pi
                pb.rotation_euler = (base.x + math.radians(job.get('arm_swing', 16) * sgn * math.sin(ph)), base.y, base.z); pb.keyframe_insert('rotation_euler', frame=f)

if job.get('hide_speaker'):  # a cutaway to an object: nobody in the way
    for o in own:
        o.hide_render = True

# ---------- a board the speaker holds up (whiteboard, clipboard, chart) ----------
if job.get('board'):
    bd = job['board']
    img = bpy.data.images.load(bd['image'])
    m = bpy.data.materials.new('board'); m.use_nodes = True
    bs = m.node_tree.nodes['Principled BSDF']; tx = m.node_tree.nodes.new('ShaderNodeTexImage'); tx.image = img
    m.node_tree.links.new(tx.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.35
    bz = hz + bd.get('z', -0.27)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(hx + bd.get('x', 0.05) * side, sc['face_front_y'] - 0.2, bz))
    pl = bpy.context.object; pl.scale = (bd.get('w', 0.34), bd.get('h', 0.25), 1)
    pl.rotation_euler = (math.radians(78), 0, math.radians(14 * side)); pl.data.materials.append(m)
    sol = pl.modifiers.new('thick', 'SOLIDIFY'); sol.thickness = 0.008
    for f in range(1, F + 1, 16):  # held by hand: a little drift
        pl.location.z = bz + rnd.uniform(-0.006, 0.006); pl.keyframe_insert('location', frame=f)
    # both hands grip the board's side edges (IK on the forearms), so it is held, not floating
    if rig and 'lowerarm_l' in rig.pose.bones:
        bpy.context.view_layer.update()
        hw = pl.scale.x / 2
        for bone, sx in (('lowerarm_l', 1), ('lowerarm_r', -1)):
            tgt = bpy.data.objects.new('grip_' + bone, None); sc.collection.objects.link(tgt)
            tgt.parent = pl; tgt.location = (sx * (hw + 0.01) / pl.scale.x, -0.05 / pl.scale.y, 0.02)
            pole = bpy.data.objects.new('pole_' + bone, None); sc.collection.objects.link(pole)
            pole.location = (pl.location.x + sx * 0.45, pl.location.y + 0.35, bz - 0.25)
            c = rig.pose.bones[bone].constraints.new('IK'); c.target = tgt; c.chain_count = 2
            c.pole_target = pole; c.pole_angle = math.radians(-90 if sx > 0 else -90)

# ---------- three-point light, game-cutscene style ----------
head = V((hx, hy, hz))


def light(name, offset, energy, color, size, at=None):
    at = at or head
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.color = color; l.size = size
    o = bpy.data.objects.new(name, l); o.location = at + V(offset); sc.collection.objects.link(o)
    o.rotation_euler = (at - o.location).to_track_quat('-Z', 'Y').to_euler()


wide = kind in ('two', 'prop')
k_e = 2.2 if wide else 1.0
light('key', (-0.9 * side, -1.0, 0.45), job.get('key', 45) * k_e, (1.0, 0.9, 0.8), 0.8 * (2 if wide else 1))
light('fill', (0.9 * side, -0.9, 0.0), job.get('fill', 12) * k_e, (0.8, 0.86, 1.0), 1.2 * (2 if wide else 1))
light('rim', (0.5 * side, 0.9, 0.5), job.get('rim', 45), job.get('rim_color', (0.75, 0.82, 1.0)), 0.6)
for k, o in enumerate(others):  # the others get their own key light so their faces read
    facing_plus_y = abs(((o['yaw'] + 180) % 360) - 180) > 90
    light(f'okey{k}', (0.6 * side, 1.0 if facing_plus_y else -1.0, 0.4), 30 * k_e, (1.0, 0.92, 0.85), 0.9, at=o['pos'])

# ---------- camera ----------
cd = bpy.data.cameras.new('cam'); cd.lens = job.get('lens', 70)
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
cd.dof.use_dof = True; cd.dof.aperture_fstop = job.get('fstop', 2.0)
close = job.get('close', False)
hat = 'HatCap' in bpy.data.objects
path = []  # (location, aim) at the first and last frame
if kind == 'chest':
    pa = job.get('print_aim', [0.0, -0.33])
    aim = head + V((pa[0], 0, pa[1]))
    pr_ = bpy.data.objects.get('Print')
    if pr_:  # aim (and focus) on the print itself, not the middle of the body behind it
        c_ = pr_.matrix_world.translation
        aim = V((c_.x + pa[0], c_.y, c_.z + pa[1] + 0.30))
    for d in (0.8, 0.72):
        path.append((aim + V((0.08 * side * d, -d, 0.02)), aim))
    cd.dof.aperture_fstop = 4.0  # the print is the point of this shot: keep all of it sharp
elif kind == 'walk' and walk_from is not None and job.get('full'):
    # full body, low and in front, like a game's hero-entrance: he walks at us, feet on the ground
    for k2, wp in enumerate((walk_from, walk_to)):
        aim = V((hx + wp.x, hy + wp.y, hz * 0.55))
        path.append((V((0.3 * side, wp.y - 2.6 + 0.3 * k2, hz * 0.45)), aim))
    cd.lens = 32; cd.dof.aperture_fstop = 8.0
elif kind == 'walk' and walk_from is not None:
    cam_at = V((0.9 * side, -2.4, hz - 0.12))
    for wp in (walk_from, walk_to):
        aim = V((hx + wp.x, hy + wp.y, hz - 0.28))
        path.append((cam_at, aim))
    cd.lens = 42; cd.dof.aperture_fstop = 4.0
elif kind == 'ots' and others:
    o = others[0]
    # over the listener's shoulder: the camera sits on the speaker's eyeline, a little to the far side of the
    # listener, so his shoulder is a soft edge of frame and never covers the face (tall listener or hat included)
    aim0 = head + V((0, 0, -0.06 + (0.05 if hat else 0)))
    lx = o['pos'].x - head.x
    away = -1.0 if lx > 0 else 1.0
    cz = max(aim0.z - 0.02, o['pos'].z - 0.2)
    aim = aim0 + V((-away * 0.08, 0, 0))          # the speaker sits on the third away from the listener
    for k2 in (0.0, 0.06):
        loc = V((head.x + away * 0.1, head.y - 2.0, cz)); loc = loc + (aim - loc).normalized() * k2
        path.append((loc, aim))
    cd.lens = 58; cd.dof.aperture_fstop = 3.2
elif kind == 'two' and others:
    pts = [head] + [o['pos'] for o in others]
    mid = sum(pts, V((0, 0, 0))) / len(pts); span = max((a - b).length for a in pts for b in pts)
    aim = mid + V((0, 0, -0.32))  # knees up: feet (and the missing floor contact) stay out of frame
    d = span * 1.1 + 1.5
    for k2 in (0.0, 0.06):
        path.append((aim + V((0.06 * side * d, -d * (1 - k2), 0.1)), aim))
    cd.lens = 45; cd.dof.aperture_fstop = 5.6
elif kind == 'prop' and props:
    p = props[job.get('focus_prop', 0)]
    aim = p['center']; d = p['size'] * 1.4
    for k2 in (0.0, 0.08):
        path.append((aim + V((0.18 * d, -d * (1 - k2), 0.15)), aim))
    cd.lens = 40; cd.dof.aperture_fstop = 4.0
else:
    dist = 0.95 if close else 1.35
    aim = head + V((0, 0, -0.03 if close else -0.12))
    if hat:  # frame the jester hat, horns and bells
        aim = aim + V((0, 0, 0.08)); dist *= 1.3
    for k2 in (0.0, 0.05):
        dd = dist * (1 - k2)
        path.append((aim + V((0.32 * side * dd, -dd, 0.03)), aim))
for f, (loc, aim) in zip((1, F), path):
    cam.location = loc
    cam.rotation_euler = (aim - loc).to_track_quat('-Z', 'Y').to_euler()
    cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f)
for f, (loc, aim) in zip((1, F), path):  # focus follows the subject (the walk comes closer)
    cd.dof.focus_distance = (aim - loc).length; cd.dof.keyframe_insert('focus_distance', frame=f)

# ---------- face: expression + blinks + lip-sync ----------
EXPR = {
    'neutral': {},
    'calm': {'eyeBlinkLeft': 0.12, 'eyeBlinkRight': 0.12, 'mouthSmileLeft': 0.22, 'mouthSmileRight': 0.14, 'browDownLeft': 0.1, 'browDownRight': 0.1},
    'smug': {'mouthSmileLeft': 0.5, 'mouthSmileRight': 0.15, 'eyeSquintLeft': 0.25, 'eyeSquintRight': 0.25, 'browDownRight': 0.25, 'eyeBlinkLeft': 0.12, 'eyeBlinkRight': 0.12},
    'angry': {'browDownLeft': 0.8, 'browDownRight': 0.8, 'noseSneerLeft': 0.25, 'noseSneerRight': 0.25, 'mouthFrownLeft': 0.3, 'mouthFrownRight': 0.3, 'eyeSquintLeft': 0.25, 'eyeSquintRight': 0.25},
    'shock': {'browInnerUp': 0.85, 'browOuterUpLeft': 0.7, 'browOuterUpRight': 0.7, 'eyeWideLeft': 0.7, 'eyeWideRight': 0.7, 'jawOpen': 0.12},
    'sad': {'browInnerUp': 0.7, 'mouthFrownLeft': 0.45, 'mouthFrownRight': 0.45, 'eyeBlinkLeft': 0.2, 'eyeBlinkRight': 0.2},
    'flirty': {'mouthSmileLeft': 0.4, 'mouthSmileRight': 0.3, 'eyeSquintLeft': 0.3, 'eyeSquintRight': 0.3, 'browOuterUpLeft': 0.3, 'eyeBlinkLeft': 0.1, 'eyeBlinkRight': 0.1},
    'disgust': {'noseSneerLeft': 0.5, 'noseSneerRight': 0.5, 'mouthUpperUpLeft': 0.3, 'mouthUpperUpRight': 0.3, 'browDownLeft': 0.45, 'browDownRight': 0.45},
}
expr = EXPR.get(job.get('expr', 'neutral'), {})
for name, v in expr.items():
    if name in keys:
        keys[name].value = v
        keys[name].keyframe_insert('value', frame=1)


def key(name, frame, value):
    if name in keys:
        keys[name].value = value; keys[name].keyframe_insert('value', frame=frame)


base_blink = expr.get('eyeBlinkLeft', 0)
f = rnd.randint(int(fps * 0.6), int(fps * 2.2))
while f < F - 3:
    for n in ('eyeBlinkLeft', 'eyeBlinkRight'):
        key(n, f - 1, base_blink); key(n, f + 1, 1.0); key(n, f + 3, base_blink)
    f += rnd.randint(int(fps * 2.0), int(fps * 4.0))

# head: small nods and turns while talking, a slow drift while listening
if rig and 'head' in rig.pose.bones:
    hb = rig.pose.bones['head']; hb.rotation_mode = 'XYZ'
    amp = 2.4 if job.get('speaking') else 1.0
    for f in range(1, F + 1, 9 if job.get('speaking') else 18):
        hb.rotation_euler = (math.radians(rnd.uniform(-amp, amp)), math.radians(rnd.uniform(-amp, amp)), math.radians(rnd.uniform(-amp, amp) * 0.6))
        hb.keyframe_insert('rotation_euler', frame=f)

# Rhubarb mouth shapes -> Meta visemes (each cue eases in and out); kept soft so teeth don't read as a grimace
VIS = {'A': ('viseme_PP', 0.9), 'B': ('viseme_kk', 0.6), 'C': ('viseme_E', 0.55), 'D': ('viseme_aa', 0.85),
       'E': ('viseme_O', 0.8), 'F': ('viseme_U', 0.8), 'G': ('viseme_FF', 0.8), 'H': ('viseme_nn', 0.7), 'X': ('viseme_sil', 0.0)}
used = sorted({v[0] for v in VIS.values()})
mouth = job.get('mouth', 0.85)
if job.get('speaking'):
    t0 = job.get('voice_offset', 0.0)
    for n in used:
        key(n, 1, 0.0)
    for c in job['cues']:
        n, amt = VIS.get(c['value'], ('viseme_sil', 0))
        if amt <= 0:
            continue
        s = 1 + (c['start'] + t0) * fps; e = 1 + (c['end'] + t0) * fps
        a = max(1, s - 2); b = min(F, e + 2)
        if a >= F:
            break
        key(n, round(a), 0.0); key(n, round(s + 0.5), amt * mouth); key(n, round(max(s + 1, e - 0.5)), amt * 0.9 * mouth); key(n, round(b), 0.0)
        if c['value'] in 'DE':
            key('jawOpen', round(s), expr.get('jawOpen', 0) + 0.1); key('jawOpen', round(b), expr.get('jawOpen', 0))

# ---------- hands: the speaker talks with one hand (beat gestures on his phrases) ----------
def has_ik(bone):
    return any(c.type == 'IK' for c in rig.pose.bones[bone].constraints)


if rig and job.get('speaking') and kind not in ('chest', 'prop') and 'lowerarm_l' in rig.pose.bones and job.get('gesture', True):
    bone = 'lowerarm_l' if side > 0 else 'lowerarm_r'
    if has_ik(bone):
        bone = 'lowerarm_r' if bone == 'lowerarm_l' else 'lowerarm_l'
    if not has_ik(bone):
        sx = 1 if bone.endswith('_l') else -1
        ml = rig.matrix_world.inverted()
        hl = ml @ V((hx, hy, hz))   # head in rig space (the rig turns with yaw; the gesture turns with it)
        tgt = bpy.data.objects.new('gesture', None); sc.collection.objects.link(tgt); tgt.parent = rig
        pole = bpy.data.objects.new('gesture_pole', None); sc.collection.objects.link(pole); pole.parent = rig
        pole.location = (hl.x + sx * 0.55, hl.y + 0.25, hl.z - 0.55)
        c = rig.pose.bones[bone].constraints.new('IK'); c.target = tgt; c.chain_count = 2; c.pole_target = pole
        c.pole_angle = math.radians(-90)
        t0 = job.get('voice_offset', 0.0)
        cues = [cc for cc in job.get('cues', []) if cc['value'] != 'X']
        if cues:
            s0 = 1 + (cues[0]['start'] + t0) * fps; e0 = 1 + (cues[-1]['end'] + t0) * fps
            poses = [(0.22, -0.3, -0.5), (0.3, -0.34, -0.42), (0.16, -0.36, -0.38), (0.26, -0.28, -0.55)]
            c.influence = 0.0; c.keyframe_insert('influence', frame=1)
            c.keyframe_insert('influence', frame=max(1, round(s0 - 3)))
            c.influence = 0.85; c.keyframe_insert('influence', frame=round(s0 + 5))
            c.keyframe_insert('influence', frame=max(round(s0 + 6), round(e0)))
            c.influence = 0.0; c.keyframe_insert('influence', frame=min(F + 20, round(e0 + 8)))
            # a beat on each phrase: the hand moves to a new spot every ~0.45 s of speech
            f = s0; k = rnd.randint(0, 3)
            while f <= e0 + 1:
                px, py, pz = poses[k % len(poses)]
                tgt.location = (hl.x + sx * px, hl.y + py, hl.z + pz); tgt.keyframe_insert('location', frame=round(f))
                f += fps * rnd.uniform(0.38, 0.55); k += 1

# ---------- ground under full-body shots (the HDRI has no floor to stand on) ----------
if job.get('floor'):
    fm = mat('floor', tuple(job.get('floor_rgb', (0.06, 0.06, 0.065))), 0.85)
    nt_ = fm.node_tree; bs = nt_.nodes['Principled BSDF']
    nz = nt_.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 6.0
    rp = nt_.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (*job.get('floor_rgb', (0.06, 0.06, 0.065)), 1)
    rp.color_ramp.elements[1].color = tuple(min(1, c * 2.2) for c in job.get('floor_rgb', (0.06, 0.06, 0.065))) + (1,)
    nt_.links.new(nz.outputs['Fac'], rp.inputs['Fac']); nt_.links.new(rp.outputs['Color'], bs.inputs['Base Color'])
    add('plane', (0, 0, 0.0), (15, 15, 1), fm)

# ---------- true PS2 look: low-poly meshes, tiny point-sampled textures, no lens blur, distance fog ----------
# (the viral game-cutscene style is stiff on purpose: a 2004 game, not a film; realistic skin with stiff acting reads as uncanny)
if job.get('lowpoly'):
    lp = job['lowpoly']
    for o in sc.objects:
        if o.type == 'MESH' and len(o.data.polygons) > 300:
            m = o.modifiers.new('ps2', 'DECIMATE'); m.decimate_type = 'COLLAPSE'
            m.ratio = lp.get('ratio', 0.14) if o.name.startswith('Body') else lp.get('ratio_cloth', 0.2)
            o.data.shade_flat() if lp.get('flat') else None
    tex = lp.get('tex', 128)
    for img in bpy.data.images:
        env = img.name.lower().endswith(('.hdr', '.exr'))
        keep = any(k in img.name.lower() for k in ('print', 'board', 'crest', 'logo'))  # words must stay readable
        t2 = lp.get('env', 1024) if env else tex
        if not keep and img.size[0] > t2 and img.source in ('FILE', 'GENERATED') and img.name not in ('Render Result', 'Viewer Node'):
            try:
                img.scale(t2, max(1, int(t2 * img.size[1] / img.size[0])))
            except Exception:
                pass
    for mt in bpy.data.materials:
        if mt.use_nodes:
            for nd in mt.node_tree.nodes:
                if nd.type == 'TEX_IMAGE' and not any(k in (nd.image.name.lower() if nd.image else '') for k in ('print', 'board', 'crest', 'logo')):
                    nd.interpolation = 'Closest'
                if nd.type == 'BSDF_PRINCIPLED':
                    for k, v in (('Specular IOR Level', 0.2), ('Coat Weight', 0.0), ('Subsurface Weight', 0.0)):
                        if k in nd.inputs:
                            nd.inputs[k].default_value = v
    sc.camera.data.dof.use_dof = False
    if hasattr(sc.eevee, 'use_shadow_jitter_viewport'):
        pass

# ---------- render ----------
eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in eng else 'BLENDER_EEVEE_NEXT'
try:
    sc.eevee.taa_render_samples = job.get('samples', 16)
except Exception:
    pass
# CPU speed: no screen-space ray tracing, light shadows only (the HDRI gives soft fill without shadow maps)
for attr, val in (('use_raytracing', False), ('shadow_ray_count', 1), ('shadow_step_count', 2), ('use_volumetric_shadows', False)):
    if hasattr(sc.eevee, attr) and job.get('fast', True):
        try:
            setattr(sc.eevee, attr, val)
        except Exception:
            pass
if job.get('fast', True):
    if hasattr(sc.world, 'sun_threshold'):
        sc.world.sun_threshold = 1000.0
    for o in sc.objects:
        if o.type == 'LIGHT' and hasattr(o.data, 'use_shadow_jitter'):
            o.data.use_shadow_jitter = False
sc.view_settings.view_transform = 'AgX'
try:
    sc.view_settings.look = job.get('look', 'AgX - Medium High Contrast')
except Exception:
    pass
sc.view_settings.exposure = job.get('exposure', -0.8)
sc.render.resolution_x, sc.render.resolution_y = job.get('res', [540, 960])
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92
if job.get('still'):
    for fr in job['still']:
        sc.frame_set(fr); sc.render.filepath = f"{job['out_dir']}/still_{fr:04d}.jpg"; bpy.ops.render.render(write_still=True)
else:
    sc.render.filepath = job['out_dir'] + '/f_'
    bpy.ops.render.render(animation=True)
print('SHOT DONE', job['out_dir'])
