"""Blender 4.5 LTS: blender -b -t 5 --factory-startup -P scripts/pick_studio.py -- run car duck toys
One transparent 5 x 3 contact sheet per pose. No classroom data goes into the art.
"""
import bpy, bmesh, sys, math
from math import sin, cos, pi, radians
from mathutils import Vector
from pathlib import Path
out = Path(__file__).resolve().parents[1] / "public" / "pick"
out.mkdir(parents=True, exist_ok=True)
args = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.view_settings.exposure=-.68
s.cycles.samples = 34 if 'proof' not in args else 10
s.cycles.use_denoising = True
s.cycles.max_bounces = 4
s.cycles.transparent_max_bounces = 3
s.render.film_transparent = True
s.render.image_settings.file_format='WEBP'
s.render.image_settings.color_mode='RGBA'
s.render.image_settings.quality=95
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - High Contrast'
try:
    pref=bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type='OPTIX'
    pref.get_devices()
    for d in pref.devices: d.use=d.type=='OPTIX'
    if any(d.use for d in pref.devices): s.cycles.device='GPU'
except Exception as e: print(e)
print('device:',s.cycles.device,flush=True)
s.world=bpy.data.worlds.new('Skylight')
s.world.color=(.34,.39,.56)
def obj(name,data=None):
    o=bpy.data.objects.new(name,data)
    s.collection.objects.link(o)
    return o
cam=obj('Portrait',bpy.data.cameras.new('Portrait'))
cam.data.type='ORTHO'
s.camera=cam
for pos,power,size,tint in [((-5,-8,10),2350,5,(1,.86,.73)),((7,-6,4),1050,5,(.72,.86,1)),((1,4,7),2350,4,(1,.9,.68))]:
    l=obj('Softbox',bpy.data.lights.new('Softbox','AREA'))
    l.location=pos
    l.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    l.data.energy=power
    l.data.size=size
    l.data.color=tint
meshes={}
mats={}
def mesh(shape):
    if shape in meshes: return meshes[shape]
    m=bpy.data.meshes.new(shape)
    b=bmesh.new()
    if shape=='block':
        bmesh.ops.create_cube(b,size=2)
        bmesh.ops.bevel(b,geom=list(b.edges),offset=.38,segments=5,affect='EDGES')
    elif shape=='disc':
        bmesh.ops.create_cone(b,cap_ends=True,cap_tris=False,segments=40,radius1=1,radius2=1,depth=2)
        bmesh.ops.bevel(b,geom=[e for e in b.edges if abs(e.verts[0].co.z-e.verts[1].co.z)<.1],offset=.16,segments=4,affect='EDGES')
    else:
        bmesh.ops.create_uvsphere(b,u_segments=32,v_segments=20,radius=1)
        for v in b.verts:
            x,y,z=v.co
            if shape=='cheeks':
                v.co=(x*(1.01-z*.134),y*(1.03-z*.09),z*.84+.16*math.tanh(z*3.3))
            if shape=='tip': v.co=(x*(1-.66*z),y*(1-.66*z),z)
    b.to_mesh(m)
    b.free()
    for p in m.polygons: p.use_smooth=True
    m.materials.append(None)
    meshes[shape]=m
    return m
def mat(hex):
    if hex in mats: return mats[hex]
    m=bpy.data.materials.new(hex)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    color=tuple((int(hex[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    p.inputs['Base Color'].default_value=color
    p.inputs['Roughness'].default_value=.22 if hex.endswith('+') else .48
    if not hex.endswith(('+','*')):
        p.inputs['Sheen Weight'].default_value=.17
        p.inputs['Roughness'].default_value=.66
        noise=m.node_tree.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=80
        noise.inputs['Detail'].default_value=2
        bump=m.node_tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.26
        bump.inputs['Distance'].default_value=.012
        m.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
        m.node_tree.links.new(bump.outputs[0],p.inputs['Normal'])
    if hex.endswith('*'):
        p.inputs['Emission Color'].default_value=color
        p.inputs['Emission Strength'].default_value=1.1
    mats[hex]=m
    return m
def part(g,pos,size,c,rot=(0,0,0),kind='ball'):
    o=obj(kind,mesh(kind))
    o.parent=g
    o.location=pos
    o.scale=size if isinstance(size,tuple) else (size,)*3
    o.rotation_euler=tuple(map(radians,rot))
    o.material_slots[0].link='OBJECT'
    o.material_slots[0].material=mat(c)
    return o
def node(g,pos=(0,0,0)):
    o=obj('joint')
    o.parent=g
    o.location=pos
    return o
def stroke(g,points,r,c):
    curve=bpy.data.curves.new('Stitch','CURVE')
    curve.dimensions='3D'
    curve.bevel_depth=r
    curve.bevel_resolution=3
    spl=curve.splines.new('BEZIER')
    spl.bezier_points.add(len(points)-1)
    for p,v in zip(spl.bezier_points,points):
        p.co=v
        p.handle_left_type=p.handle_right_type='AUTO'
    curve.materials.append(mat(c))
    o=obj('Stitch',curve)
    o.parent=g
    return o
ink='261322+'
milk='fff3d8'
pink='ff5966'
ice='fffcf8*'
gold='ffac22+'
dark='293151'
fur=['fff3e7','d48a55','ffca1b','fff9eb','ff813a','ffdea3','9c9dd0','f4a527','82d979','94b5d6','ffabba','e59b55','aa754f','38447a','edbd84']
jersey=['ec3864','0bada0','3682e1','f14149','25b98f','f05733','6d55cd','2282bf','ffc229','dc386f','635bbf','03a79b','ef4d27','16b7cb','dd488c']
# rabbit, bear, chick, panda, fox, puppy, cat, tiger, frog, koala, pig, lion, monkey, penguin, hamster

def eye(g,x,y,z,k=1):
    e=node(g,(x,y,z))
    e.rotation_euler.z=.27 if x>0 else -.27
    part(e,(0,0,0),(.095*k,.056*k,.123*k),'321629+')
    part(e,(0,-.04*k,-.024*k),(.073*k,.023*k,.086*k),'6f301c+')
    part(e,(0,-.056*k,.006*k),(.067*k,.019*k,.083*k),'190d22+')
    part(e,(-.024*k,-.078*k,.048*k),.029*k,ice)
    part(e,(.036*k,-.071*k,-.025*k),.012*k,ice)
def animal(g,i):
    c=fur[i]
    isbird=i in (2,13)
    wide=1.10 if i in (1,5,9,14) else 1
    g.scale.x*=wide
    part(g,(0,0,0),(.692,.56,.568),c,kind='cheeks')
    if i==11:
        for j in range(12):
            a=j*pi/6
            part(g,(.62*sin(a),.136,.53*cos(a)),.24,'a63c1f')
    for d in [-1,1]:
        ear='ff7d84' if i in (0,6,10,14) else 'a94d36'
        if i==0:
            part(g,(d*.267,.12,.642),(.166,.13,.421),c,(-24,d*17,0))
            part(g,(d*.267,.014,.68),(.093,.038,.31),ear,(-24,d*17,0))
        elif i in (4,6,10):
            part(g,(d*.465,.035,.411),(.219,.18,.344),c,(0,d*19,0),'tip')
            part(g,(d*.465,-.111,.466),(.12,.05,.206),ear,(0,d*19,0),'tip')
        elif i==5:
            part(g,(d*.657,.14,.16),(.213,.224,.445),'75301e',(-40,-d*26,2))
        elif i==8:
            part(g,(d*.336,-.13,.384),.232,c)
            part(g,(d*.336,-.297,.407),(.175,.085,.174),milk)
        elif not isbird:
            e=.29 if i in (9,12) else .211
            x=.621 if i in (9,12) else .473
            z=.12 if i==12 else .388
            part(g,(d*x,.066,z),(e,e*.76,e),ink if i in (3,7) else c)
            if i!=3: part(g,(d*x,-e*.48,z),(e*.66,e*.28,e*.64),ear if i not in (9,7) else milk)
        # 3-dimensional face patches and embroidered markings
        if i in (3,5) and (i==3 or d==-1):
            part(g,(d*.265,-.505,.04),(.184,.08,.223),'302031' if i==3 else 'ac5726',(0,-d*32,d*18))
        if i in (4,13,12,14):
            part(g,(d*.18,-.447,-.095),(.365,.151,.325),milk,(0,-d*30,d*15))
        if i in (6,7,4,14):
            for k in range(2):
                part(g,(d*.567,-.354,.062-k*.125),(.126,.029,.036),
                     '46387a' if i==6 else '84331c',(0,-d*7,d*49))
        if i==8: eye(g,d*.33,-.378,.414,1)
        else:
            y=-.582 if i in (4,12,13,14) or i==3 or (i==5 and d==-1) else -.536
            eye(g,d*.26,y,.037,1.03)
            if i not in (3,5,13,14):
                part(g,(d*.255,-.482,.236),(.076,.028,.025),'633136',(-22,d*9,d*23))
        part(g,(d*.403,-.481 if i not in (4,12,13,14) else -.543,-.111),(.103,.029,.059),pink,(0,0,d*28))
    # A few tufts for each silhouette
    if i in (2,5,7,9,11,13):
        for j in range(3):
            part(g,(-.115+j*.098,0,.544),(.08,.094,.182-.031*j),c,(-24,(-1+j)*33-14,0),'tip')
    if i in (7,6):
        for x in [-.143,0,.143]: part(g,(x,-.428,.374),(.047,.049,.134),'883423' if i==7 else '58468a',(-37,0,0))
    if isbird:
        part(g,(0,-.614,-.139),(.14,.13,.087),'f24c15+')
        part(g,(0,-.684,-.109),(.147,.122,.046),ink)
        part(g,(0,-.645,-.062),(.182,.164,.065),'ff940a+')
    elif i==10:
        part(g,(0,-.587,-.066),(.189,.113,.135),'ff6d85+')
        for d in [-1,1]:part(g,(d*.07,-.689,-.059),(.024,.012,.046),'9d273b')
    elif i==8:
        stroke(g,[(-.203,-.564,.063),(0,-.584,-.028),(.203,-.564,.063)],.021,ink)
    else:
        smile=i in (0,1,4,5,6,7,11,12,14)
        if smile:
            part(g,(0,-.614,-.159),(.122,.057,.139),ink)
            part(g,(0,-.653,-.211),(.074,.024,.049),'ff647a')
        for d in [-1,1]:
            part(g,(d*.082,-.566,-.077),(.129,.122,.106),milk)
        part(g,(0,-.687,-.044),(.079,.052,.053) if i!=9 else (.097,.086,.135),ink if i!=0 else 'a12e52+')
        if not smile: stroke(g,[(-.09,-.659,-.165),(0,-.661,-.196),(.09,-.659,-.165)],.014,ink)
        if i in (6,7):
            for d in [-1,1]:
                for j in range(2):
                    stroke(g,[(d*.18,-.657,-.093-j*.045),(d*.405,-.609,-.157-j*.078)],.008,ink)
    if i in (0,3,14,10):
        for j in range(5):
            a=j*2*pi/5
            part(g,(-.383+.105*sin(a),-.363,.395+.105*cos(a)),(.082,.056,.087),'ff5576')
        part(g,(-.383,-.412,.395),.074,gold)
    if i in (1,2,5,12,13):
        # brimmed baseball caps, panel seams and button
        cap=node(g,(0,0,.404))
        cap.rotation_euler=(.14,-.19,.18)
        j=jersey[i]
        part(cap,(0,0,.066),(.528,.47,.273),j)
        part(cap,(0,.015,.337),.064,milk)
        part(cap,(0,-.356,.034),(.472,.34,.055),j)
        part(cap,(0,-.404,.132),(.081,.04,.08),milk)
        stroke(cap,[(-.401,-.264,.092),(-.29,-.239,.246),(0,.012,.337)],.012,milk)

def runner(g,i):
    c=fur[i]
    j=jersey[i]
    spine=node(g,(0,0,.785))
    part(spine,(0,0,.01),(.382,.321,.415),j)
    part(spine,(0,.04,-.206),(.364,.294,.217),'253867')
    part(spine,(0,-.278,-.002),(.189,.078,.144),milk,kind='block')
    for k in [-1,1]:part(spine,(k*.056,-.356,0),(.025,.009,.071),j)
    # Knotted scarf trailing in the wind.
    part(spine,(0,-.026,.271),(.395,.362,.121),gold if i%2 else 'f41f45')
    part(spine,(0,.289,.264),.146,'ef343b')
    ribbon=node(spine,(0,.351,.261))
    for k in [-1,1]:
        part(ribbon,(k*.115,.282,0),(.108,.436,.063),gold if i%2 else 'ff354d',(12*k,0,-k*22))
    head=node(spine,(0,-.014,.809))
    animal(head,i)
    legs=[]
    arms=[]
    for d in [-1,1]:
        a=node(spine,(d*.3,0,.123))
        part(a,(d*.09,.029,-.112),(.138,.153,.188),j,(0,-d*26,0))
        part(a,(d*.145,-.068,-.26),(.123,.156,.119),milk)
        part(a,(d*.155,-.181,-.262),(.141,.137,.139),c)
        arms.append(a)
        l=node(g,(d*.182,0,.569))
        part(l,(0,0,-.104),(.141,.161,.194),dark)
        shank=node(l,(0,0,-.223))
        part(shank,(0,0,-.081),(.108,.111,.156),milk)
        part(shank,(0,0,-.061),(.112,.114,.036),j)
        shoe=node(shank,(0,-.044,-.199))
        part(shoe,(0,-.03,0),(.17,.238,.135),j)
        part(shoe,(0,-.047,-.081),(.178,.263,.059),milk,kind='block')
        part(shoe,(0,-.193,-.013),(.151,.099,.087),milk)
        for k in [0,1]:part(shoe,(0,-.085-.051*k,.117-.021*k),(.11,.019,.018),milk)
        legs.append((l,shank,shoe))
    base=g.location.z
    base_x=g.location.x
    def pose(f):
        phase=f*pi/5
        v=sin(phase)
        stumble=f==11
        g.location.x=base_x-(.34 if stumble else 0)
        g.location.z=base+.035+.133*v*v if not stumble else base+.036
        g.rotation_euler.z=radians(61 if f!=10 else -8)
        spine.rotation_euler=(.234+.05*cos(2*phase) if not stumble else .96,.058*v,.155*cos(phase))
        head.rotation_euler=(-.265+.041*cos(2*phase),-.037*v,-.30-.089*cos(phase) if f!=10 else .12)
        ribbon.rotation_euler.x=.27*sin(phase+.32)
        for d,(l,shin,foot),arm in zip([-1,1],legs,arms):
            k=max(0,d*cos(phase+.3))
            l.rotation_euler.x=d*v*.876-.252 if not stumble else .66
            shin.rotation_euler.x=.20+k*.90
            foot.rotation_euler.x=-.21-.32*k
            arm.rotation_euler.x=-d*v*1.16-.16 if not stumble else -1.36
            arm.rotation_euler.y=-d*(.27 if not stumble else .62)
        if f==10:
            spine.rotation_euler=(0,0,0)
            for l,shin,foot in legs:
                l.rotation_euler.x=-.12
                shin.rotation_euler.x=.18
                foot.rotation_euler.x=-.06
    return pose

def kart(g,i):
    g.rotation_euler.z=radians(47)
    g.scale=(.852,)*3
    g.location.z+=.18
    paint=jersey[(i+1)%15]+'+'
    head=node(g,(0,.11,1.505))
    head.rotation_euler=(-.22,0,-.30)
    head.scale=(1.055,)*3
    animal(head,i)
    for d in [-1,1]:
        part(g,(d*.832,.05,.611),(.182,.438,.225),milk,kind='block')
        part(g,(d*.979,.05,.617),(.055,.179,.148),gold)
    part(g,(0,-.17,.73),( .68,.78,.369),paint,kind='block')
    part(g,(0,-.49,.56),(.96,.814,.252),paint,kind='block')
    part(g,(0,-.276,.358),(.99,1.01,.119),dark,kind='block')
    part(g,(0,-1.271,.57),(.39,.056,.112),dark,kind='block')
    part(g,(0,-1.323,.58),(.265,.024,.026),milk)
    part(g,(0,-.985,.8),(.24,.33,.046),milk)
    part(g,(0,-.985,.832),(.115,.146,.027),gold)
    part(g,(0,1.113,.934),(1.035,.214,.094),paint,kind='block')
    stroke(g,[(-.51,-.537,.86),(-.36,-.666,1.086),(0,-.737,1.121),(.36,-.666,1.086),(.51,-.537,.86)],.064,dark)
    for d in [-1,1]:
        part(g,(d*.61,1,.655),(.066,.08,.27),dark)
        part(g,(d*.6,-1.209,.674),(.219,.093,.152),gold)
        part(g,(d*.6,-1.257,.698),(.151,.075,.103),ice)
        part(g,(d*.77,-.29,.99),(.173,.10,.101),paint)
        part(g,(d*.381,-.64,1.094),(.132,.157,.14),fur[i])
        for y in (-.75,.707):
            part(g,(d*.967,y,.415),(.378,.378,.196),dark,(0,90,0),'disc')
            part(g,(d*1.154,y,.415),(.24,.24,.041),milk,(0,90,0),'disc')
            part(g,(d*1.198,y,.415),(.17,.17,.034),paint,(0,90,0),'disc')
            part(g,(d*1.232,y,.415),(.076,.076,.018),gold,(0,90,0),'disc')
def duck(g,i):
    g.scale=(.97,)*3
    g.location.z+=.032
    c=['ffbe0f+','fff6d9+','ffc63a+','ffcc31+','ff9636+'][i%5]
    j=jersey[i]+'+'
    g.rotation_euler.z=radians(42)
    part(g,(0,.006,.73),(1.058,1.135,.571),c)
    part(g,(0,.98,.967),(.387,.45,.482),c,(-42,0,0),'tip')
    for d in [-1,1]:
        part(g,(d*.926,.108,.846),(.222,.623,.303),c,(21,0,d*6))
    part(g,(0,-.316,1.536),(.81,.721,.727),c,kind='cheeks')
    for d in [-1,1]:
        for k in range(3):
            part(g,(d*1.094,.36-k*.195,.964-k*.12),(.056,.243,.091),'ff9226',(23,0,0))
    part(g,(0,-.284,1.045),(.795,.736,.167),j)
    part(g,(0,-1.01,1.108),(.14,.111,.14),gold)
    for d in [-1,1]:
        eye(g,d*.339,-.983,1.656,1.41)
        part(g,(d*.48,-.888,1.495),(.131,.043,.063),pink,(0,0,d*34))
    part(g,(0,-1.084,1.414),(.306,.239,.132),'ef5012+')
    part(g,(0,-1.133,1.477),(.36,.268,.127),'ff8a12+')
    if i%3==0:
        part(g,(0,-.24,2.15),(.58,.559,.319),j)
        part(g,(0,-.732,2.166),(.61,.416,.068),j,(-4,0,0))
        part(g,(0,-.229,2.47),.092,milk)
    elif i%3==1:
        for d in [-1,1]: part(g,(d*.173,-.436,2.29),(.198,.124,.166),j,(0,-d*15,0))
        part(g,(0,-.54,2.257),.123,gold)
    else:
        for d in [-1,1]:
            part(g,(d*.761,-.306,1.637),(.14,.321,.303),j)
            part(g,(d*.852,-.306,1.637),(.091,.211,.216),milk)
        stroke(g,[(-.771,-.314,1.699),(0,-.309,2.325),(.771,-.314,1.699)],.068,j)
def prop(g,i):
    if i==0:
        # Saucer with a friendly pilot behind the instrument panel
        part(g,(0,0,.997),(1.33,.968,.379),'7750d5+')
        part(g,(0,0,1.094),(1.389,1,.196),'a891ff+')
        part(g,(0,0,.745),(.71,.64,.15),'67ffe6*')
        for j in range(7):
            a=(j-3)*.411
            part(g,(1.302*sin(a),-.96*cos(a),1.054),.103,'ffe45a*')
        part(g,(0,.16,1.367),(.871,.629,.911),'68d5f1+')
        part(g,(0,-.336,1.701),(.598,.335,.46),'99ec95')
        for d in [-1,1]:
            eye(g,d*.231,-.64,1.769,1.3)
            part(g,(d*.345,-.615,1.65),(.087,.022,.04),pink)
        stroke(g,[(-.108,-.676,1.652),(0,-.679,1.59),(.108,-.676,1.652)],.022,ink)
        part(g,(0,-.44,1.293),(.91,.398,.137),'6e88d2+')
        part(g,(0,.16,2.363),(.044,.044,.221),dark)
        part(g,(0,.16,2.57),.158,'ffb820*')
    elif i==1:
        part(g,(0,0,1.32),1.21,'f38048+')
        part(g,(0,-1.042,1.661),(.399,.066,.187),'ffdb92*',(-20,22,0))
    elif i in (2,3):
        part(g,(0,0,1.135),(1.207,1.207,.297),dark,kind='disc')
        part(g,(0,0,1.32),(1.12,1.12,.283),'ffd948+' if i==2 else 'fb6294+',kind='disc')
        part(g,(0,0,1.547),(.824,.824,.299),milk,kind='disc')
        part(g,(0,0,1.777),(.646,.646,.264),'fa7338+' if i==2 else 'b648b1+')
    elif i in (4,5):
        part(g,(0,0,.685),(.186,.195,.573),'96532e')
        for x,z,r in [(0,1.936,.702),(-.456,1.426,.547),(.42,1.462,.623)]:
            part(g,(x,0,z),(r,r,r*1.08),'26bf79' if i==4 else '88d738')
        for x,z in [(-.32,1.91),(.29,1.697),(.01,1.345)]:
            part(g,(x,-.655,z),.13,'ff753a' if i==4 else 'ffe55c')
    elif i==6:
        for j in range(3):
            a=j*2*pi/3
            part(g,(.702*sin(a),.696*cos(a),1.056),(.645,.665,.117),'4ebf6e')
        for j in range(8):
            a=j*pi/4
            part(g,(.41*sin(a),.41*cos(a),1.371),(.19,.427,.213),'ff95bb',(22,0,-j*45))
        part(g,(0,0,1.527),.288,gold)
    elif i==7:
        for d in [-1,1]: part(g,(d*.962,0,.898),(.12,.167,.688),milk,kind='block')
        part(g,(0,0,1.44),(1.235,.149,.267),'f64a36',kind='block')
        for x in [-.81,-.27,.27,.81]: part(g,(x,-.023,1.44),(.132,.151,.265),milk,(0,12,0),'block')
    elif i==8:
        for j in range(5):
            a=2*pi*j/5
            part(g,(.588*sin(a),0,1.32+.588*cos(a)),(.453,.35,.715),gold,(0,j*72,0),'tip')
        part(g,(0,0,1.32),(.773,.38,.78),gold)
    elif i==9:
        for x,z,r in [(0,1.36,.764),(-.735,1.14,.508),(.69,1.161,.58)]:
            part(g,(x,0,z),r,milk)
    else:
        # Pearl pinballs in five finishes
        part(g,(0,0,1.32),1.24,['fa3d63+','008bd7+','fda626+','8764ea+','09b388+'][i-10])
        part(g,(0,-1.135,1.73),(.87,.144,.87),milk,(-19,0,0))

def studio(what):
    for o in list(s.objects):
        if o.type not in {'CAMERA','LIGHT'}: bpy.data.objects.remove(o,do_unlink=True)
    angle=radians({'run':11,'car':19,'duck':16,'toys':19}[what])
    gap=3.04 if what!='toys' else 2.96
    center=1.32
    cam.location=(0,-26*cos(angle),center+26*sin(angle))
    cam.rotation_euler=(pi/2-angle,0,0)
    cam.data.ortho_scale=5*gap
    size=240 if what=='run' else 288
    s.render.resolution_x=5*size
    s.render.resolution_y=3*size
    s.render.resolution_percentage=100
    rigs=[]
    for i in range(15):
        r=1-i//5
        g=node(None,((i%5-2)*gap,gap*r*sin(angle),gap*r*cos(angle)))
        if what=='run': rigs.append(runner(g,i))
        elif what=='car': kart(g,i)
        elif what=='duck': duck(g,i)
        else: prop(g,i)
    for f in (([2,11] if 'proof' in args else range(12)) if rigs else [0]):
        for apply in rigs:apply(f)
        stem=what+(str(f) if rigs else '')
        s.render.filepath=str(out/(stem+'.webp'))
        bpy.ops.render.render(write_still=True)
        print('Rendered',stem,flush=True)
for what in args:
    if what in ('run','car','duck','toys'):studio(what)
