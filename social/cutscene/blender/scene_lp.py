"""Render one COURT scene: a whole timeline in one Blender run (set + cast + mocap + mouths + cameras cut by markers).

blender -b SET.blend -P scene_lp.py -- JOB.json

JOB (written by court.py):
  chars   {cid: char.blend}
  actors  {cid: {"pos": [x,y,z], "yaw": deg, "height": h}}           start of the scene
  segs    {cid: [{"f0","f1","action","to": [x,y,z,yaw] | null}]}      what each body does; "to" = walk there
  mouths  {cid: [[frame, open, wide, o, jaw], ...]}                  painted mouth sprites + jaw, keyed per frame
  looks   {cid: [[frame, target_cid], ...]}                          who each head turns to
  cams    [{"f0","f1","kind","who","partner"}]                       wide / two / single / close / ots / follow
  frames, fps, res [w,h], samples, out (folder for f_00001.jpg ...)
"""
import bpy, json, math, os, sys
import mathutils
from mathutils import Vector as V

job = json.load(open(sys.argv[sys.argv.index('--') + 1]))
sc = bpy.context.scene
KIT = os.environ.get('LP_KIT', '/tmp/q')
UALS = [os.path.join(KIT, 'Universal Animation Library[Standard]', 'Unreal-Godot', 'UAL1_Standard.glb'),
        os.path.join(KIT, 'Universal Animation Library 2[Standard]', 'Unreal-Godot', 'UAL2_Standard.glb')]
for u in UALS:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=u)
    for o in [o for o in bpy.data.objects if o not in before]:
        bpy.data.objects.remove(o)

fps = job.get('fps', 24)
sc.render.fps = fps
sc.frame_start = 1; sc.frame_end = job['frames']
WALK_SPEED = 1.3 / 32 * 24  # m/s, measured from the library's root-motion walk (1.3 m per 32-frame cycle at 24 fps)

rigs, bodies, heads = {}, {}, {}
for cid, path in job['chars'].items():
    with bpy.data.libraries.load(path, link=False) as (src, dst):
        dst.objects = src.objects
    for o in dst.objects:
        if o is None:
            continue
        sc.collection.objects.link(o)
        if o.type == 'ARMATURE':
            rigs[cid] = o; o.name = 'Rig_' + cid
            o.rotation_mode = 'XYZ'  # the glTF import leaves quaternions on, which would ignore every yaw we key
        if o.type == 'MESH' and o.name.startswith('Body'):
            bodies[cid] = o


def fcurves(act):
    if act is None:
        return []
    if hasattr(act, 'fcurves') and len(getattr(act, 'fcurves')):
        return list(act.fcurves)
    out = []
    for layer in getattr(act, 'layers', []):
        for strip in layer.strips:
            for cb in getattr(strip, 'channelbags', []):
                out += list(cb.fcurves)
    return out


def yaw_between(a, b):
    """Rig yaw (degrees) that makes a body at a face toward b (bodies face -Y at yaw 0)."""
    d = V(b) - V(a)
    return math.degrees(math.atan2(d.x, -d.y)) if d.length > 1e-4 else 0.0


# ---------------------------------------------------------------- bodies: mocap clips on the NLA, root moves for walks
for cid, rig in rigs.items():
    a = job['actors'][cid]
    pos = V(a['pos']); yaw = a.get('yaw', 0.0)
    rig.location = pos; rig.rotation_euler = (0, 0, math.radians(yaw))
    rig.keyframe_insert('location', frame=1); rig.keyframe_insert('rotation_euler', frame=1)
    rig.animation_data_create()
    tracks = [rig.animation_data.nla_tracks.new(), rig.animation_data.nla_tracks.new()]
    for k, s in enumerate(job['segs'].get(cid, [])):
        act = bpy.data.actions.get(s['action']) or bpy.data.actions['Idle_Loop']
        alen = act.frame_range[1] - act.frame_range[0]
        f0 = s['f0'] - (4 if k else 0); f1 = s['f1'] + 4
        st = tracks[k % 2].strips.new(f'{cid}_{k}', int(f0), act)
        st.repeat = max(0.05, (f1 - f0) / max(1.0, alen))
        st.blend_in = 6 if k else 0; st.blend_out = 6
        st.extrapolation = 'NOTHING'
        st.frame_start_ui = f0
        if s.get('offset'):
            st.action_frame_start = act.frame_range[0] + s['offset'] % alen
            st.action_frame_end = st.action_frame_start + alen
        if s.get('to'):  # walk: turn toward the target, move at walking speed, then turn to the mark's facing
            to = V(s['to'][:3]); tyaw = s['to'][3]
            wyaw = yaw_between(pos, to)
            # take the short way round
            while wyaw - yaw > 180: wyaw -= 360
            while wyaw - yaw < -180: wyaw += 360
            rig.rotation_euler = (0, 0, math.radians(yaw)); rig.keyframe_insert('rotation_euler', frame=s['f0'])
            rig.rotation_euler = (0, 0, math.radians(wyaw)); rig.keyframe_insert('rotation_euler', frame=s['f0'] + 6)
            rig.location = pos; rig.keyframe_insert('location', frame=s['f0'])
            rig.location = to; rig.keyframe_insert('location', frame=s['f1'])
            while tyaw - wyaw > 180: tyaw -= 360
            while tyaw - wyaw < -180: tyaw += 360
            rig.rotation_euler = (0, 0, math.radians(wyaw)); rig.keyframe_insert('rotation_euler', frame=s['f1'] - 4)
            rig.rotation_euler = (0, 0, math.radians(tyaw)); rig.keyframe_insert('rotation_euler', frame=s['f1'] + 6)
            pos, yaw = to, tyaw
        elif s.get('face') is not None:  # turn on the spot to face a point
            fyaw = s['face']
            while fyaw - yaw > 180: fyaw -= 360
            while fyaw - yaw < -180: fyaw += 360
            rig.rotation_euler = (0, 0, math.radians(yaw)); rig.keyframe_insert('rotation_euler', frame=s['f0'])
            rig.rotation_euler = (0, 0, math.radians(fyaw)); rig.keyframe_insert('rotation_euler', frame=s['f0'] + 8)
            yaw = fyaw

# ---------------------------------------------------------------- props the script needs (speaker, party ice)
def pmat(name, rgb, rough=0.5, emit=0.0, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1); b.inputs['Emission Strength'].default_value = emit
    return m


def pbox(name, loc, size, m, yaw=0.0, bevel=0.01):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = size; o.rotation_euler = (0, 0, math.radians(yaw))
    bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m)
    if bevel:
        bv = o.modifiers.new('bev', 'BEVEL'); bv.width = bevel; bv.segments = 2
    return o


for pr in job.get('props', []):
    x, y, z = pr.get('pos', (0, 0, 0)); yaw = pr.get('yaw', 0.0)
    if pr['kind'] == 'speaker':
        pbox('Speaker', (x, y, z + 0.32), (0.36, 0.3, 0.64), pmat('spk', (0.03, 0.03, 0.035), 0.6), yaw)
        r = math.radians(yaw); fwd = V((math.sin(r), -math.cos(r), 0))
        for dz, rad in ((0.45, 0.11), (0.2, 0.07)):
            bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=rad, depth=0.02, location=V((x, y, z + dz)) + fwd * 0.155,
                                                rotation=(math.radians(90), 0, r))
            bpy.context.object.data.materials.append(pmat('cone', (0.12, 0.12, 0.13), 0.35))
        pbox('SpkLED', V((x, y, z + 0.6)) + fwd * 0.152, (0.2, 0.004, 0.012), pmat('led', (0.2, 0.9, 1.0), emit=4), yaw, 0)
    elif pr['kind'] == 'ice' and pr.get('hold'):
        who, bone = pr['hold']; r = rigs[who]; sc.frame_set(1)
        hand = r.matrix_world @ r.pose.bones[bone].head
        bag = pbox('IceBagHeld', hand - V((0, 0, 0.17)), (0.2, 0.13, 0.27), pmat('bag', (0.85, 0.92, 1.0), 0.15, alpha=0.9), 0, 0.035)
        lab = pbox('IceLabelHeld', hand - V((0, 0.068, 0.16)), (0.15, 0.004, 0.08), pmat('lab', (0.15, 0.4, 0.95), 0.6), 0, 0)
        for o in (bag, lab):
            mw = o.matrix_world.copy(); o.parent = r; o.parent_type = 'BONE'; o.parent_bone = bone; o.matrix_world = mw
    elif pr['kind'] == 'ice':
        for k in range(pr.get('n', 2)):
            r = math.radians(yaw + 12 * k); off = V((math.cos(r), math.sin(r), 0)) * 0.36 * k
            pbox('IceBag', V((x, y, z + 0.13)) + off, (0.3, 0.2, 0.26), pmat('bag', (0.85, 0.92, 1.0), 0.15, alpha=0.9), yaw + 12 * k, 0.04)
            pbox('IceLabel', V((x, y, z + 0.15)) + off + V((math.sin(r), -math.cos(r), 0)) * -0.102,
                 (0.22, 0.004, 0.1), pmat('lab', (0.15, 0.4, 0.95), 0.6), yaw + 12 * k, 0)


# ---------------------------------------------------------------- heads turn to whoever they are listening or talking to
look_empties = {}
for cid, rig in rigs.items():
    e = bpy.data.objects.new('Look_' + cid, None); sc.collection.objects.link(e)
    look_empties[cid] = e
    pb = rig.pose.bones['Head']
    # which of the head bone's own axes points out of the face (bodies face -Y in rest)
    ml = rig.data.bones['Head'].matrix_local.to_3x3()
    axes = {'TRACK_X': ml.col[0], 'TRACK_NEGATIVE_X': -ml.col[0], 'TRACK_Y': ml.col[1], 'TRACK_NEGATIVE_Y': -ml.col[1],
            'TRACK_Z': ml.col[2], 'TRACK_NEGATIVE_Z': -ml.col[2]}
    best = min(axes, key=lambda k: axes[k].y)
    c = pb.constraints.new('DAMPED_TRACK'); c.target = e; c.track_axis = best; c.influence = 0.6


def head_pos(cid, frame):
    sc.frame_set(frame)
    r = rigs[cid]
    return r.matrix_world @ r.pose.bones['Head'].head


# aim the empty at the target's head; the constraint's influence keeps part of the mocap's own head motion
for cid, rows in job.get('looks', {}).items():
    e = look_empties[cid]
    for fr, tgt in rows:
        if tgt in rigs:
            p = head_pos(tgt, fr)
        else:
            continue
        e.location = p + V((0, 0, 0.04)); e.keyframe_insert('location', frame=fr)
for cid in rigs:
    if not job.get('looks', {}).get(cid):
        rigs[cid].pose.bones['Head'].constraints[-1].influence = 0.0

LOOK_MAX = math.radians(70)
for cid, rows in job.get('looks', {}).items():
    if not rows:
        continue
    e = look_empties[cid]; r = rigs[cid]; fix = []
    for fr in range(1, job['frames'] + 1, 3):
        sc.frame_set(fr)
        hd = r.matrix_world @ r.pose.bones['Head'].head
        fwd = r.matrix_world.to_3x3() @ V((0, -1, 0)); fwd.z = 0
        to = e.location - hd; to.z = 0
        if fwd.length > 1e-3 and to.length > 1e-3 and fwd.angle(to) > LOOK_MAX:
            fix.append((fr, hd + fwd.normalized() * 2.0))
    for fr, loc in fix:
        e.location = loc; e.keyframe_insert('location', frame=fr)

# ---------------------------------------------------------------- mouths: sprite factors + jaw shape key per frame
for cid, rows in job.get('mouths', {}).items():
    body = bodies.get(cid)
    if not body:
        continue
    m = body.data.materials[0]; nt = m.node_tree
    nodes = {k: nt.nodes.get(k + '_fac') for k in ('mouth_open', 'mouth_wide', 'mouth_o')}
    jaw = body.data.shape_keys.key_blocks.get('jaw') if body.data.shape_keys else None
    for fr, op, wd, oo, jw in rows:
        for key, val in (('mouth_open', op), ('mouth_wide', wd), ('mouth_o', oo)):
            n = nodes[key]
            if n:
                n.inputs[1].default_value = val; n.inputs[1].keyframe_insert('default_value', frame=fr)
        if jaw:
            jaw.value = jw; jaw.keyframe_insert('value', frame=fr)

# ---------------------------------------------------------------- cameras, one per shot, cut by timeline markers
def place(cam, eye, at, lens, fr):
    cam.location = eye
    cam.rotation_euler = (V(at) - V(eye)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    cam.keyframe_insert('location', frame=fr); cam.keyframe_insert('rotation_euler', frame=fr)


def body_pos(cid, fr):
    sc.frame_set(fr)
    return rigs[cid].matrix_world.translation.copy(), rigs[cid].rotation_euler.z


def facing(yaw):
    return V((math.sin(yaw), -math.cos(yaw), 0))  # bodies face -Y at yaw 0


for k, c in enumerate(job['cams']):
    cam = bpy.data.objects.new(f'Cam{k:02d}', bpy.data.cameras.new(f'Cam{k:02d}')); sc.collection.objects.link(cam)
    cam.data.sensor_width = 36; cam.data.clip_end = 300
    f0, f1, kind = c['f0'], c['f1'], c['kind']
    who, partner = c.get('who'), c.get('partner')
    mid = (f0 + f1) // 2
    hp = head_pos(who, mid) if who else None
    if kind == 'wide':
        eye, at = V(c['eye']), V(c['at'])
        place(cam, eye, at, c.get('lens', 24), f0); place(cam, eye + (at - eye).normalized() * 0.5, at, c.get('lens', 24), f1)
    elif kind in ('single', 'close', 'medium'):
        p, yaw = body_pos(who, mid)
        fwd = facing(yaw)
        if partner:  # cheat the camera toward the partner's side so the eyeline reads
            pp, _ = body_pos(partner, mid)
            side = (pp - p); side.z = 0
            fwd = (fwd + side.normalized() * 0.55).normalized() if side.length > 0.1 else fwd
        dist = {'single': 1.15, 'close': 0.82, 'medium': 2.3}[kind]
        lens = {'single': 50, 'close': 58, 'medium': 40}[kind]
        hp = head_pos(who, mid)
        aim = hp + V((0, 0, {'single': 0.07, 'close': 0.1, 'medium': -0.25}[kind]))  # the head bone sits at the skull base
        drop = {'single': 0.12, 'close': 0.02, 'medium': 0.0}[kind]
        e0 = aim + fwd * (dist + 0.12) + V((0, 0, -0.02)); e1 = aim + fwd * dist + V((0, 0, -0.02))
        place(cam, e0, aim - V((0, 0, drop)), lens, f0)
        place(cam, e1, aim - V((0, 0, drop)), lens, f1)
    elif kind == 'ots':
        p, _ = body_pos(who, mid); q, _ = body_pos(partner, mid)
        hp = head_pos(who, mid); hq = head_pos(partner, mid)
        d = (hp - hq); d.z = 0; d.normalize()
        lat = V((-d.y, d.x, 0))
        eye = hq - d * 0.7 + lat * 0.38 + V((0, 0, 0.02))
        place(cam, eye, hp - V((0, 0, 0.1)), 40, f0); place(cam, eye + d * 0.12, hp - V((0, 0, 0.1)), 40, f1)
    elif kind == 'two':
        p, _ = body_pos(who, mid); q, _ = body_pos(partner, mid)
        m = (p + q) / 2; d = (q - p); d.z = 0
        n = V((-d.y, d.x, 0)).normalized()
        if n.y > 0:
            n = -n  # stay on the camera side of the set (-Y)
        dist = 1.4 + d.length * 1.5  # a 9:16 frame is narrow: two people need room
        eye = m + n * dist + V((0, 0, 1.5)); at = m + V((0, 0, 1.3))
        place(cam, eye, at, 28, f0); place(cam, eye + (at - eye).normalized() * 0.25, at, 28, f1)
    elif kind == 'follow':  # tracks a walker from the front-side, full body
        for fr in range(f0, f1 + 1, 6):
            p, yaw = body_pos(who, fr)
            fwd = facing(yaw); lat = V((-fwd.y, fwd.x, 0))
            side = -lat if c.get('side', 'street') == 'street' else lat
            eye = p + fwd * 1.6 + side * 2.2 + V((0, 0, 1.3)); at = p + V((0, 0, 1.15))
            place(cam, eye, at, 36, fr)
    elif kind == 'insert':  # the shirt, readable
        p, yaw = body_pos(who, mid); fwd = facing(yaw)
        sc.frame_set(mid); r = rigs[who]
        chest = r.matrix_world @ r.pose.bones['spine_03'].head
        place(cam, chest + fwd * 0.75 + V((0, 0, 0.04)), chest + V((0, 0, 0.06)), 50, f0)
        place(cam, chest + fwd * 0.62 + V((0, 0, 0.04)), chest + V((0, 0, 0.06)), 50, f1)
    # the cutscene key light: a soft light beside this shot's camera on the subject, on only during the shot
    if who:
        ld = bpy.data.lights.new(f'Key{k:02d}', 'AREA'); ld.size = 1.2; ld.color = (1.0, 0.93, 0.85)
        kl = bpy.data.objects.new(f'Key{k:02d}', ld); sc.collection.objects.link(kl)
        sc.frame_set(mid)
        tgt = head_pos(who, mid)
        ce = cam.matrix_world.translation.copy()
        d = (tgt - ce); d.z = 0
        lat = V((-d.y, d.x, 0)).normalized() if d.length > 1e-3 else V((1, 0, 0))
        kl.location = ce + lat * 0.9 + V((0, 0, 0.6)) - d.normalized() * 0.2 if kind != 'follow' else tgt + V((0.8, -1.5, 0.8))
        kl.rotation_euler = (tgt - kl.location).to_track_quat('-Z', 'Y').to_euler()
        e_on = c.get('key', 30 if kind in ('single', 'close', 'ots', 'insert') else 60 if kind == 'medium' else 80)
        if kind == 'follow':  # the key light walks with him
            for fr in range(f0, f1 + 1, 6):
                t = head_pos(who, fr); kl.location = t + V((0.6, -1.4, 0.7)); kl.keyframe_insert('location', frame=fr)
                kl.rotation_euler = (t - kl.location).to_track_quat('-Z', 'Y').to_euler(); kl.keyframe_insert('rotation_euler', frame=fr)
        for fr, val in ((1, 0.0), (f0, e_on), (f1 + 1, 0.0)):
            ld.energy = val; ld.keyframe_insert('energy', frame=fr)
        if ld.animation_data and ld.animation_data.action:
            for fc in fcurves(ld.animation_data.action):
                for kp in fc.keyframe_points:
                    kp.interpolation = 'CONSTANT'
    mk = sc.timeline_markers.new(f'cut{k}', frame=f0); mk.camera = cam
    if k == 0:
        sc.camera = cam

if job.get('debug'):
    for fr in job['debug']:
        sc.frame_set(fr)
        for cid, r in rigs.items():
            print('DBG', fr, cid, tuple(round(x, 2) for x in r.matrix_world.translation), round(math.degrees(r.rotation_euler.z), 1),
                  'mw-fwd', tuple(round(x, 2) for x in (r.matrix_world.to_3x3() @ V((0, -1, 0)))))
        print('DBG cam', sc.camera.name if sc.camera else None, tuple(round(x, 2) for x in sc.camera.matrix_world.translation))
    sys.exit(0)

# ---------------------------------------------------------------- render
w, h = job.get('res', [270, 480])
sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = 100
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = job.get('samples', 8)
sc.view_settings.view_transform = 'AgX'
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 95
os.makedirs(job['out'], exist_ok=True)
sc.render.filepath = os.path.join(job['out'], 'f_')
if job.get('range'):
    sc.frame_start, sc.frame_end = job['range']
only = job.get('only_frames')
if only:
    for fr in only:
        sc.frame_set(fr); sc.render.filepath = os.path.join(job['out'], f'f_{fr:04d}'); bpy.ops.render.render(write_still=True)
else:
    bpy.ops.render.render(animation=True)
print('SCENE DONE', job['out'])
