# Renders one shot: a character .blend, a set (HDRI), a camera, lip-sync and expression keys.
# Run: blender -b <char.blend> -P shot.py -- <job.json>
# job: { hdri, hdri_rot, frames, fps, out_dir, res:[w,h], speaking, cues:[{start,end,value}], expr, close, side, seed, still:[frame] }
import bpy, sys, json, math, mathutils, random

job = json.load(open(sys.argv[sys.argv.index('--') + 1:][0]))
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
sc = bpy.context.scene
fps = job.get('fps', 24)
sc.render.fps = fps
sc.frame_start = 1; sc.frame_end = job['frames']
rnd = random.Random(job.get('seed', 1))
body = bpy.data.objects['Body']
keys = body.data.shape_keys.key_blocks
hx, hy, hz = sc['head']

# ---------- set: HDRI lights the face and is the background ----------
w = bpy.data.worlds.new('set'); sc.world = w; w.use_nodes = True
nt = w.node_tree; bg = nt.nodes['Background']
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(job['hdri'])
mapn = nt.nodes.new('ShaderNodeMapping'); coord = nt.nodes.new('ShaderNodeTexCoord')
mapn.inputs['Rotation'].default_value = (0, 0, math.radians(job.get('hdri_rot', 0)))
nt.links.new(coord.outputs['Generated'], mapn.inputs['Vector']); nt.links.new(mapn.outputs['Vector'], env.inputs['Vector'])
nt.links.new(env.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = job.get('hdri_strength', 0.8)

# ---------- three-point light, game-cutscene style ----------
head = mathutils.Vector((hx, hy, hz))
def light(name, offset, energy, color, size):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.color = color; l.size = size
    o = bpy.data.objects.new(name, l); o.location = head + mathutils.Vector(offset); sc.collection.objects.link(o)
    o.rotation_euler = (head - o.location).to_track_quat('-Z', 'Y').to_euler()
side = job.get('side', 1)
light('key', (-0.9 * side, -1.0, 0.45), job.get('key', 45), (1.0, 0.9, 0.8), 0.8)
light('fill', (0.9 * side, -0.9, 0.0), job.get('fill', 12), (0.8, 0.86, 1.0), 1.2)
light('rim', (0.5 * side, 0.9, 0.5), job.get('rim', 45), job.get('rim_color', (0.75, 0.82, 1.0)), 0.6)

# ---------- camera: chest-up or close, slight angle, slow push, tiny handheld drift ----------
cd = bpy.data.cameras.new('cam'); cd.lens = job.get('lens', 70)
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
cd.dof.use_dof = True; cd.dof.aperture_fstop = job.get('fstop', 2.0)
close = job.get('close', False)
dist = 0.95 if close else 1.35
aim = head + mathutils.Vector((0, 0, -0.03 if close else -0.12))
if job.get('aim') == 'chest':
    aim = head + mathutils.Vector((0.0, 0, -0.33)); dist = 0.75
elif 'HatCap' in bpy.data.objects:  # frame the whole jester hat, horns and bells
    aim = aim + mathutils.Vector((0, 0, 0.07)); dist *= 1.15
cd.dof.focus_distance = dist
for f in (1, job['frames']):
    k = (f - 1) / max(1, job['frames'] - 1)
    d = dist * (1 - 0.05 * k)
    cam.location = aim + mathutils.Vector((0.32 * side * d, -d, 0.03))
    cam.rotation_euler = (aim - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f)

# a board the character holds up (whiteboard, clipboard, chart): job.board = {image, w, h, z, x}
if job.get('board'):
    bd = job['board']
    img = bpy.data.images.load(bd['image'])
    m = bpy.data.materials.new('board'); m.use_nodes = True
    bs = m.node_tree.nodes['Principled BSDF']; tx = m.node_tree.nodes.new('ShaderNodeTexImage'); tx.image = img
    m.node_tree.links.new(tx.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.35
    bpy.ops.mesh.primitive_plane_add(size=1, location=(hx + bd.get('x', 0.05) * side, sc['face_front_y'] - 0.2, hz + bd.get('z', -0.33)))
    pl = bpy.context.object; pl.scale = (bd.get('w', 0.34), bd.get('h', 0.25), 1)
    pl.rotation_euler = (math.radians(78), 0, math.radians(14 * side)); pl.data.materials.append(m)
    sol = pl.modifiers.new('thick', 'SOLIDIFY'); sol.thickness = 0.008
    for f in range(1, job['frames'] + 1, 16):  # held by hand: a little drift
        pl.location.z = hz + bd.get('z', -0.33) + rnd.uniform(-0.006, 0.006); pl.keyframe_insert('location', frame=f)

# the character turns a little toward whoever he talks to (shot-reverse-shot eyelines)
yaw = math.radians(job.get('yaw', 0))

# body idle sway so it is never frozen
for f in range(1, job['frames'] + 1, 12):
    body.rotation_euler = (0, 0, yaw + math.radians(rnd.uniform(-1.2, 1.2)))
    body.keyframe_insert('rotation_euler', frame=f)

# ---------- face: expression + blinks + lip-sync ----------
EXPR = {
    'neutral': {},
    'calm': {'eyeBlinkLeft': 0.32, 'eyeBlinkRight': 0.32, 'browDownLeft': 0.25, 'browDownRight': 0.25, 'mouthSmileLeft': 0.08},
    'smug': {'mouthSmileLeft': 0.55, 'mouthSmileRight': 0.15, 'eyeSquintLeft': 0.3, 'eyeSquintRight': 0.3, 'browDownRight': 0.3, 'eyeBlinkLeft': 0.2, 'eyeBlinkRight': 0.2},
    'angry': {'browDownLeft': 0.9, 'browDownRight': 0.9, 'noseSneerLeft': 0.4, 'noseSneerRight': 0.4, 'mouthFrownLeft': 0.4, 'mouthFrownRight': 0.4, 'eyeSquintLeft': 0.3, 'eyeSquintRight': 0.3},
    'shock': {'browInnerUp': 0.9, 'browOuterUpLeft': 0.8, 'browOuterUpRight': 0.8, 'eyeWideLeft': 0.8, 'eyeWideRight': 0.8, 'jawOpen': 0.18},
    'sad': {'browInnerUp': 0.8, 'mouthFrownLeft': 0.6, 'mouthFrownRight': 0.6, 'eyeBlinkLeft': 0.2, 'eyeBlinkRight': 0.2},
    'flirty': {'mouthSmileLeft': 0.45, 'mouthSmileRight': 0.35, 'eyeSquintLeft': 0.35, 'eyeSquintRight': 0.35, 'browOuterUpLeft': 0.35, 'eyeBlinkLeft': 0.15, 'eyeBlinkRight': 0.15},
    'disgust': {'noseSneerLeft': 0.7, 'noseSneerRight': 0.7, 'mouthUpperUpLeft': 0.5, 'mouthUpperUpRight': 0.5, 'browDownLeft': 0.5, 'browDownRight': 0.5},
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
while f < job['frames'] - 3:
    for n in ('eyeBlinkLeft', 'eyeBlinkRight'):
        key(n, f - 1, base_blink); key(n, f + 1, 1.0); key(n, f + 3, base_blink)
    f += rnd.randint(int(fps * 2.0), int(fps * 4.0))

# Rhubarb mouth shapes -> Meta visemes (each cue eases in and out)
VIS = {'A': ('viseme_PP', 1.0), 'B': ('viseme_kk', 0.8), 'C': ('viseme_E', 0.9), 'D': ('viseme_aa', 1.0),
       'E': ('viseme_O', 0.9), 'F': ('viseme_U', 0.9), 'G': ('viseme_FF', 1.0), 'H': ('viseme_nn', 0.9), 'X': ('viseme_sil', 0.0)}
used = sorted({v[0] for v in VIS.values()})
if job.get('speaking'):
    t0 = job.get('voice_offset', 0.0)
    for n in used:
        key(n, 1, 0.0)
    for c in job['cues']:
        n, amt = VIS.get(c['value'], ('viseme_sil', 0))
        if amt <= 0:
            continue
        s = 1 + (c['start'] + t0) * fps; e = 1 + (c['end'] + t0) * fps
        a = max(1, s - 2); b = min(job['frames'], e + 2)
        key(n, round(a), 0.0); key(n, round(s + 0.5), amt * job.get('mouth', 1.0)); key(n, round(max(s + 1, e - 0.5)), amt * 0.9 * job.get('mouth', 1.0)); key(n, round(b), 0.0)
        # a little jaw with open shapes for life
        if c['value'] in 'DCE':
            key('jawOpen', round(s), expr.get('jawOpen', 0) + 0.12); key('jawOpen', round(b), expr.get('jawOpen', 0))

# ---------- render ----------
eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in eng else 'BLENDER_EEVEE_NEXT'
try:
    sc.eevee.taa_render_samples = job.get('samples', 16)
except Exception:
    pass
# CPU speed: no screen-space ray tracing, light shadows only (the HDRI gives soft fill without shadow maps)
for attr, val in (('use_raytracing', False), ('shadow_ray_count', 1), ('shadow_step_count', 2), ('use_shadow_jitter_viewport', False),
                  ('volumetric_tile_size', '16'), ('use_volumetric_shadows', False), ('fast_gi_method', 'GLOBAL_ILLUMINATION')):
    if hasattr(sc.eevee, attr) and job.get('fast', True):
        try:
            setattr(sc.eevee, attr, val)
        except Exception:
            pass
if job.get('fast', True):
    sc.world.sun_threshold = 1000.0 if hasattr(sc.world, 'sun_threshold') else 0
    for o in sc.objects:
        if o.type == 'LIGHT':
            if hasattr(o.data, 'use_shadow_jitter'):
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
