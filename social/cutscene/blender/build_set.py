"""Build one COURT set as a game level (Quaternius Downtown City MegaKit + Car Pack, CC0) and save it as a .blend.

blender -b --python build_set.py -- SET OUT.blend

Sets: line (the queue outside Club Halo, night), club (inside Club Halo), forum (the rater's basement).
Every set marks where people stand with empties named MARK_<name> (location + facing), so shots place the cast by name.
"""
import bpy, math, os, sys
import mathutils
from mathutils import Vector as V

argv = sys.argv[sys.argv.index('--') + 1:]
SET, OUT = argv[0], argv[1]
KIT = os.environ.get('LP_KIT', '/tmp/q')
CITY = os.path.join(KIT, 'Exports', 'glTF (Godot)')
CARS = os.path.join(KIT, 'cars', 'Realistic Car Pack - Nov 2018', 'OBJ')
HERE = os.path.dirname(os.path.abspath(__file__))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
_cache = {}


def piece(name, loc=(0, 0, 0), rot=0.0, scale=1.0):
    """Place a kit piece (linked copy of its mesh) at loc, turned rot degrees about Z."""
    if name not in _cache:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(CITY, name + '.gltf'))
        new = [o for o in bpy.data.objects if o not in before]
        meshes = [o for o in new if o.type == 'MESH']
        _cache[name] = meshes
        for o in new:
            o.location = (0, 0, 0); o.rotation_euler = (0, 0, 0)
            sc.collection.objects.unlink(o) if o.name in sc.collection.objects else None
            for c in o.users_collection:
                c.objects.unlink(o)
    out = []
    for src in _cache[name]:
        o = bpy.data.objects.new(name, src.data); sc.collection.objects.link(o)
        o.location = loc; o.rotation_euler = (0, 0, math.radians(rot)); o.scale = (scale,) * 3
        out.append(o)
    return out


def car(name, loc, rot):
    before = set(bpy.data.objects)
    bpy.ops.wm.obj_import(filepath=os.path.join(CARS, name + '.obj'))
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        o.location = loc; o.rotation_euler = (0, 0, math.radians(rot))
    return new


def mat(name, rgb, rough=0.5, emit=0.0, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1); b.inputs['Emission Strength'].default_value = emit
    return m


def box(name, loc, size, m, rot=0.0, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = size; o.rotation_euler = (0, 0, math.radians(rot))
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new('bev', 'BEVEL'); b.width = bevel; b.segments = 2
    return o


def cyl(name, loc, r, h, m, verts=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=(loc[0], loc[1], loc[2] + h / 2))
    o = bpy.context.object; o.name = name; o.data.materials.append(m); bpy.ops.object.shade_smooth()
    return o


def light(name, typ, loc, energy, rgb, size=0.3, rot=None, spot=None):
    ld = bpy.data.lights.new(name, typ); ld.energy = energy; ld.color = rgb
    if hasattr(ld, 'shadow_soft_size'):
        ld.shadow_soft_size = size
    if spot and typ == 'SPOT':
        ld.spot_size = math.radians(spot); ld.spot_blend = 0.6
    o = bpy.data.objects.new(name, ld); sc.collection.objects.link(o); o.location = loc
    if rot:
        o.rotation_euler = [math.radians(a) for a in rot]
    return o


def text(name, body, loc, size, m, rot=(90, 0, 0), extrude=0.02, font=None):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.size = size; cu.extrude = extrude
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    if font and os.path.exists(font):
        cu.font = bpy.data.fonts.load(font)
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    o.data.materials.append(m)
    return o


def mark(name, loc, face_deg):
    """Where a person stands; face_deg = direction they look (0 = toward -Y, the camera side of most sets)."""
    e = bpy.data.objects.new('MARK_' + name, None); sc.collection.objects.link(e)
    e.location = loc; e.rotation_euler = (0, 0, math.radians(face_deg))
    return e


def tune_kit(wet=False):
    """Night street: asphalt and concrete get wet (low roughness) so neon reflects, the way PS2 night levels did it."""
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not b:
            continue
        if wet and any(k in m.name for k in ('Asphalt', 'Concrete', 'Sidewalk', 'MetalConcrete')):
            for l in list(b.inputs['Roughness'].links):
                m.node_tree.links.remove(l)
            b.inputs['Roughness'].default_value = 0.18


def world(rgb, strength, fog=0.0, fog_rgb=(0.5, 0.5, 0.6)):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*rgb, 1); bg.inputs[1].default_value = strength
    if fog:
        vol = w.node_tree.nodes.new('ShaderNodeVolumePrincipled')
        vol.inputs['Density'].default_value = fog; vol.inputs['Color'].default_value = (*fog_rgb, 1)
        out = w.node_tree.nodes['World Output']; w.node_tree.links.new(vol.outputs[0], out.inputs['Volume'])


FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'


# =========================================================================================== THE LINE
def build_line():
    """Club Halo's front on Court Street at night. Club front at y=0 facing -Y; sidewalk y -3..0; street y -9..-3."""
    piece('Building_Medium_2_001', (0, 0.6, 0))
    piece('Building_Small_1', (-14.6, 2.0, 0))
    piece('Building_Large_2', (19.0, 0.3, 0))
    for x in range(-27, 31, 3):
        piece('Sidewalk_Straight_3m', (x, -1.5, 0))
        piece('Sidewalk_Straight_3m', (x, 1.5, 0)) if False else None
    for x in range(-24, 30, 12):
        piece('Street_2Lane', (x, -6.0, 0), rot=90)
    for x in range(-27, 31, 3):
        piece('Sidewalk_Straight_3m', (x, -10.5, 0), rot=180)
    piece('Building_Large_2', (-6, -12.6, 0), rot=180)
    piece('Building_Medium_2_001', (14, -12.6, 0), rot=180)
    # parked cars: one at the far kerb, a taxi waiting on the club side down the street
    car('SUV', (-10.5, -7.6, 0), -90); car('Taxi', (9.5, -4.4, 0), 90)

    neon_c = mat('neon_cyan', (0.25, 0.85, 1.0), emit=4)
    neon_m = mat('neon_mag', (1.0, 0.15, 0.55), emit=4)
    black = mat('matte_black', (0.02, 0.02, 0.025), 0.6)
    gold = mat('brass', (0.85, 0.62, 0.25), 0.25, metal=1.0)
    velvet = mat('velvet', (0.45, 0.02, 0.06), 0.9)
    # the club door: a black canopy, the HALO sign and a halo ring over the door
    box('Canopy', (0, -1.1, 3.3), (4.2, 2.2, 0.18), black, bevel=0.02)
    for x in (-2.0, 2.0):
        cyl('CanopyPole', (x, -2.1, 0), 0.04, 3.3, gold)
    text('HaloSign', 'HALO', (0, -2.25, 3.75), 0.9, neon_c, extrude=0.04, font=FONT)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.55, minor_radius=0.04, location=(0, -2.25, 4.75), rotation=(math.radians(90), 0, 0))
    ring = bpy.context.object; ring.name = 'HaloRing'; ring.data.materials.append(neon_c)
    text('ClubSub', 'CLUB', (0, -2.25, 3.08), 0.26, neon_m, extrude=0.01, font=FONT)
    light('HaloGlow', 'POINT', (0, -2.9, 4.0), 900, (0.3, 0.85, 1.0), size=1.0)
    light('DoorWarm', 'POINT', (0, -0.6, 2.8), 250, (1.0, 0.55, 0.3), size=0.5)
    # velvet line: brass posts and a sagging rope from the door out along the kerb (x -1 .. -9)
    posts = [V((x, -2.0, 0)) for x in (-1.3, -3.3, -5.3, -7.3, -9.3)]
    for p in posts:
        cyl('Post', p, 0.05, 0.95, gold); bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07, location=p + V((0, 0, 1.0)))
        bpy.context.object.data.materials.append(gold)
    for a, b in zip(posts, posts[1:]):
        mid = (a + b) / 2 + V((0, 0, 0.72))
        cu = bpy.data.curves.new('Velvet', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.025; cu.bevel_resolution = 3
        sp = cu.splines.new('BEZIER'); sp.bezier_points.add(2)
        for bp, p in zip(sp.bezier_points, (a + V((0, 0, 0.92)), mid, b + V((0, 0, 0.92)))):
            bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
        o = bpy.data.objects.new('Velvet', cu); sc.collection.objects.link(o); o.data.materials.append(velvet)
    # bouncer's podium
    box('Podium', (1.6, -1.6, 0.55), (0.55, 0.45, 1.1), black, bevel=0.03)
    light('PodiumLamp', 'SPOT', (1.6, -1.75, 1.35), 30, (1.0, 0.8, 0.55), size=0.05, rot=(0, 0, 0), spot=60)
    # street lights: sodium orange
    for x in (-12, 6, 22):
        cyl('LampPole', (x, -2.7, 0), 0.07, 6.0, black)
        box('LampHead', (x, -3.4, 6.0), (0.3, 1.5, 0.15), black)
        light('Sodium', 'SPOT', (x, -3.8, 5.85), 2200, (1.0, 0.55, 0.22), size=0.3, rot=(0, 0, 0), spot=110)
    # magenta wash from a shop sign down the street, cyan wash from the club
    light('ShopNeon', 'AREA', (-14, -2.6, 3.5), 600, (1.0, 0.2, 0.6), size=3.0, rot=(90, 0, 0))
    moon = light('Moon', 'SUN', (0, 0, 20), 0.12, (0.55, 0.65, 1.0), rot=(55, 0, -30))
    world((0.012, 0.016, 0.035), 1.0, fog=0.006, fog_rgb=(0.55, 0.6, 0.8))
    tune_kit(wet=True)
    # marks: bouncer at the podium, the line along the rope, the hero walking up the open lane
    mark('bouncer', (1.2, -1.75, 0), 0)
    mark('door', (0, -1.2, 0), 0)
    for k, x in enumerate((-2.2, -4.2, -6.2, -8.2)):
        mark(f'line{k + 1}', (x, -1.25, 0), 0)
    mark('approach', (-3.5, -3.0, 0), -70)
    mark('front', (0, -2.6, 0), 180)
    sc['set'] = {'name': 'line', 'night': True}


# =========================================================================================== CLUB HALO (inside)
def build_club():
    """A 12 x 10 m room: bar on the left wall, DJ booth at the back, halo light rig over the floor."""
    floor = mat('club_floor', (0.03, 0.03, 0.035), 0.15)
    wall = mat('club_wall', (0.05, 0.035, 0.06), 0.8)
    bar_top = mat('bar_top', (0.12, 0.09, 0.06), 0.25)
    bar_front = mat('bar_front', (0.04, 0.03, 0.035), 0.5)
    neon_c = mat('neon_cyan', (0.25, 0.85, 1.0), emit=4)
    neon_m = mat('neon_mag', (1.0, 0.15, 0.55), emit=4)
    gold = mat('brass', (0.85, 0.62, 0.25), 0.25, metal=1.0)
    for x in range(-6, 7, 4):
        for y in range(-4, 7, 4):
            piece('Floor_4x4', (x, y, 0))
    box('Floor', (0, 1, -0.02), (14, 12, 0.04), floor)
    box('WallBack', (0, 7, 2.5), (14, 0.2, 5), wall); box('WallL', (-7, 1, 2.5), (0.2, 12, 5), wall)
    box('WallR', (7, 1, 2.5), (0.2, 12, 5), wall); box('Ceiling', (0, 1, 5), (14, 12, 0.2), wall)
    for x in range(-6, 7, 2):
        piece('Brick_InteriorWall_3', (x, 6.7, 0), rot=180) if False else None
    # bar along the left wall
    box('BarFront', (-5.2, 1.0, 0.55), (0.6, 6, 1.1), bar_front, bevel=0.02)
    box('BarTop', (-5.15, 1.0, 1.12), (0.85, 6.2, 0.06), bar_top, bevel=0.01)
    box('BarLED', (-4.86, 1.0, 0.08), (0.02, 6, 0.04), neon_m)
    box('Shelf1', (-6.7, 1.0, 1.6), (0.35, 5, 0.04), bar_top); box('Shelf2', (-6.7, 1.0, 2.2), (0.35, 5, 0.04), bar_top)
    box('ShelfGlow', (-6.85, 1.0, 1.9), (0.02, 5, 1.1), mat('shelf_glow', (1.0, 0.6, 0.3), emit=3))
    bottle_cols = [(0.1, 0.4, 0.15), (0.5, 0.3, 0.05), (0.7, 0.7, 0.75), (0.25, 0.08, 0.05)]
    k = 0
    for z in (1.62, 2.22):
        for y in [1.0 + 0.32 * i for i in range(-7, 8)]:
            c = bottle_cols[k % 4]; k += 1
            cyl('Bottle', (-6.7, y, z), 0.045, 0.3, mat(f'bottle{k}', c, 0.1), verts=10)
    for y in (-1.2, 0.4, 2.0, 3.6):  # stools
        cyl('Stool', (-4.4, y, 0), 0.03, 0.75, gold); cyl('Seat', (-4.4, y, 0.75), 0.2, 0.06, bar_front)
    # DJ booth at the back with a lit front
    box('Booth', (0, 5.6, 0.6), (3.2, 1.0, 1.2), bar_front, bevel=0.02)
    box('BoothLED', (0, 5.08, 0.6), (3.0, 0.02, 0.9), neon_c)
    box('Decks', (0, 5.6, 1.25), (1.4, 0.6, 0.1), mat('decks', (0.08, 0.08, 0.09), 0.4))
    # halo rig: a cyan ring over the dance floor
    bpy.ops.mesh.primitive_torus_add(major_radius=2.2, minor_radius=0.06, location=(1.0, 2.0, 4.2))
    ring = bpy.context.object; ring.name = 'HaloRig'; ring.data.materials.append(neon_c)
    # booths on the right
    for y in (-1.5, 2.5):
        box('Couch', (6.2, y, 0.35), (1.0, 2.4, 0.7), mat('couch', (0.35, 0.03, 0.08), 0.7), bevel=0.06)
        box('CouchBack', (6.6, y, 0.9), (0.3, 2.4, 0.9), mat('couch2', (0.35, 0.03, 0.08), 0.7), bevel=0.06)
        cyl('Table', (5.2, y, 0), 0.4, 0.5, bar_top)
    text('HaloWall', 'HALO', (0, 6.88, 3.4), 1.0, neon_c, rot=(90, 0, 180), extrude=0.03, font=FONT)
    # light: dim warm base, colour washes, a spot on the bar, haze
    light('RigCyan', 'SPOT', (1.0, 2.0, 4.6), 2500, (0.3, 0.8, 1.0), size=0.5, rot=(0, 0, 0), spot=70)
    light('WashMag', 'AREA', (4, -3, 4.5), 900, (1.0, 0.2, 0.6), size=4, rot=(30, 0, 0))
    light('BarSpot', 'AREA', (-4.6, 1.0, 3.5), 500, (1.0, 0.75, 0.5), size=2, rot=(0, 0, 0))
    light('BoothGlow', 'POINT', (0, 4.6, 0.8), 150, (0.3, 0.85, 1.0), size=1)
    light('Fill', 'POINT', (0, -4, 2.5), 200, (0.6, 0.55, 0.8), size=2)
    world((0.004, 0.003, 0.008), 1.0, fog=0.03, fog_rgb=(0.6, 0.5, 0.8))
    mark('bar_inside', (-5.9, 1.0, 0), 90)       # bartender behind the bar, facing the room
    mark('bar1', (-4.2, 0.4, 0), -90)            # at the bar, facing it
    mark('bar2', (-4.2, 2.0, 0), -90)
    mark('dj', (0, 6.1, 0), 180)
    mark('floor1', (1.0, 2.0, 0), 0); mark('floor2', (2.2, 1.0, 0), 45)
    mark('entrance', (2.0, -4.0, 0), 180)
    sc['set'] = {'name': 'club', 'night': True}


# =========================================================================================== THE FORUM (basement)
def build_forum():
    """The rater's basement: desk with three chart monitors, ring light, whiteboard, cans."""
    conc = mat('concrete', (0.32, 0.31, 0.3), 0.9)
    carpet = mat('carpet', (0.12, 0.11, 0.13), 1.0)
    desk_m = mat('desk', (0.06, 0.06, 0.065), 0.4)
    for x in range(-4, 5, 4):
        for y in range(-2, 7, 4):
            piece('Floor_4x4', (x, y, 0))
    box('Rug', (0, 2.2, 0.005), (3.2, 2.4, 0.01), carpet)
    box('WallBack', (0, 4.2, 1.4), (8, 0.2, 2.8), conc); box('WallL', (-4, 1, 1.4), (0.2, 7, 2.8), conc)
    box('WallR', (4, 1, 1.4), (0.2, 7, 2.8), conc); box('Ceiling', (0, 1, 2.8), (8, 7, 0.1), conc)
    box('Duct', (-1.5, 3.6, 2.55), (5, 0.4, 0.3), mat('duct', (0.55, 0.55, 0.56), 0.35, metal=0.8))
    box('Desk', (0, 3.4, 0.74), (2.4, 0.8, 0.05), desk_m)
    for x in (-1.1, 1.1):
        box('DeskLeg', (x, 3.4, 0.37), (0.05, 0.7, 0.74), desk_m)
    # three monitors with charts (screens are images made by the shot from data, a placeholder glow here)
    charts = os.path.join(HERE, '..', 'prints')
    for k, (x, rot) in enumerate(((-0.75, 18), (0, 0), (0.75, -18))):
        box('Monitor', (x, 3.6, 1.12), (0.68, 0.04, 0.42), desk_m, rot=rot)
        scr = mat(f'screen{k}', (0.4, 0.75, 1.0), emit=2.5)
        img = os.path.join(charts, f'screen{k + 1}.png')
        if os.path.exists(img):
            nt = scr.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img)
            b = nt.nodes['Principled BSDF']; nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
            nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        sc_o = box('Screen', (x - 0.022 * math.sin(math.radians(rot)), 3.6 - 0.025, 1.12), (0.64, 0.005, 0.38), scr, rot=rot)
    # ring light on a stand, whiteboard, mini fridge, cans
    cyl('RingStand', (1.7, 2.6, 0), 0.02, 1.5, desk_m)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.25, minor_radius=0.03, location=(1.7, 2.6, 1.6), rotation=(math.radians(90), 0, math.radians(-30)))
    bpy.context.object.data.materials.append(mat('ringlight', (1, 1, 1), emit=8))
    light('RingLight', 'AREA', (1.7, 2.5, 1.6), 120, (1, 0.97, 0.92), size=0.5, rot=(90, 0, -30))
    box('Whiteboard', (-3.85, 1.6, 1.4), (0.04, 1.8, 1.0), mat('board', (0.92, 0.92, 0.9), 0.3))
    box('Fridge', (3.5, 3.6, 0.45), (0.5, 0.5, 0.9), mat('fridge', (0.85, 0.85, 0.87), 0.4))
    for k in range(5):
        cyl('Can', (-0.9 + 0.12 * k, 3.15, 0.765), 0.033, 0.12, mat(f'can{k}', [(0.1, 0.9, 0.3), (0.1, 0.4, 0.95)][k % 2], 0.3, metal=0.6), verts=10)
    cyl('Chair', (0, 2.7, 0), 0.25, 0.48, desk_m); box('ChairBack', (0, 2.45, 0.85), (0.5, 0.08, 0.7), desk_m)
    # light: monitor blue + one bare bulb
    light('MonitorGlow', 'AREA', (0, 3.3, 1.15), 80, (0.45, 0.7, 1.0), size=1.5, rot=(90, 0, 0))
    light('Bulb', 'POINT', (-1.2, 1.0, 2.5), 120, (1.0, 0.8, 0.55), size=0.1)
    light('Fill', 'AREA', (0, -2.5, 1.8), 60, (0.6, 0.65, 0.8), size=3, rot=(90, 0, 0))
    world((0.01, 0.01, 0.012), 1.0)
    mark('desk', (0, 2.7, 0), 180)       # seated at the desk, facing the monitors
    mark('turn', (0.2, 2.5, 0), 0)        # turned round to the room
    mark('guest', (-1.2, 0.8, 0), -60)
    mark('board', (-3.2, 1.6, 0), -90)
    sc['set'] = {'name': 'forum', 'night': False}


{'line': build_line, 'club': build_club, 'forum': build_forum}[SET]()
sc.render.engine = 'BLENDER_EEVEE'
import json
marks = {o.name[5:]: [round(o.location.x, 3), round(o.location.y, 3), round(o.location.z, 3), round(math.degrees(o.rotation_euler.z), 1)]
         for o in bpy.data.objects if o.name.startswith('MARK_')}
open(OUT + '.marks.json', 'w').write(json.dumps(marks, indent=1))
bpy.ops.wm.save_as_mainfile(filepath=OUT)
print('SET BUILT', SET, OUT)
