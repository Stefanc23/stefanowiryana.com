"""Build the editable, skinned Emberwing sculpt and its browser mesh with Blender.

Run with Blender 5.3's Python module from the project root. Coordinates are
measured on the original portrait (1254 px). We model in
image X, image Y, depth towards the viewer, then convert to Blender Z-up.
"""
from math import sin, cos, pi, sqrt, exp, atan2
from pathlib import Path
import os
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.environ.get("EMBER_OUT", ROOT / "artwork"))
OUT.mkdir(parents=True, exist_ok=True)
ART = ROOT / "public/art/readingNook.webp"
S = 170
V = Vector
tau = 2*pi
bones = {}
parts = []


def space(p):
    x,y,d = p
    return V(((x-617)/S, -d/S, (787-y)/S))


def bone(name, parent, pivot):
    bones[name] = (parent, space(pivot))
    return name


def mix(a,b,u):
    return a*(1-u) + b*u


def smooth(t):
    t = min(1,max(0,t))
    return t*t*(3-2*t)


def weights(a,b,t):
    return {a:1-t,b:t}


def cat(points,t):
    k=max(0,min(1,t))*(len(points)-1)
    i=min(len(points)-2,int(k))
    t=k-i
    a,b,c,d=[points[max(0,min(len(points)-1,j))] for j in (i-1,i,i+1,i+2)]
    return [b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
            for a,b,c,d in zip(a,b,c,d)]


def panel(label, group, typ, n, m, fn, loop=False, front=True):
    verts, faces, skin = [], [], []
    count=m if loop else m+1
    for i in range(n+1):
        u=i/n
        for j in range(count):
            v=j/m
            p=fn(u,v)
            verts.append(space(p))
            w=group(u,v,p) if callable(group) else group
            skin.append({w:1} if isinstance(w,str) else w)
            if i<n and j<m:
                a=i*count+j
                b=i*count+(j+1)%count
                faces.append((a,b,b+count,a+count))
    parts.append((label,typ,verts,faces,skin,front))


def loft(name, group, rings, typ="scale", steps=24, sides=32, sculpt=None):
    # Vertical rings of varying ellipticity. The depth center can sweep
    # independently so the breastbone, cheeks and spine have their own curves.
    def sample(u,v):
        y,l,r,z,d=cat(rings,u)
        theta=(v-.5)*tau
        x=mix(l,r,.5+.5*sin(theta))
        pt=V((x,y,z+cos(theta)*d))
        return sculpt(pt,theta) if sculpt else pt
    panel(name,group,typ,steps,sides,sample,True)


def tube(name,group,points,typ="scale",steps=18,sides=12,ribs=0,front=True):
    # Parallel-transport frames keep the tail, toes and tapered horns untwisted.
    frames=[]
    normal=V((0,0,1))
    for i in range(steps+1):
        u=i/steps
        key=cat(points,u)
        a=V(cat(points,u-.0001)[:3])
        b=V(cat(points,u+.0001)[:3])
        tangent=(b-a).normalized()
        side=tangent.cross(normal)
        if side.length < 1e-5:
            side=tangent.cross(V((0,1,0)))
        side.normalize()
        normal=side.cross(tangent).normalized()
        radius=max(.12,key[3])
        if ribs:
            radius*=1-.04*exp(-((u*ribs-round(u*ribs))/.1)**2)
        frames.append((V(key[:3]),side*radius,normal*(max(.12,key[4]) if len(key)>4 else radius)))
    def sample(u,v):
        c,s,n=frames[round(steps*u)]
        return c+s*sin(tau*v)+n*cos(tau*v)
    panel(name,group,typ,steps,sides,sample,True,front)


def oval(name,group,center,size,typ="scale",n=12,m=18,front=True):
    def sample(u,v):
        a=(u-.5)*pi
        t=tau*v
        return V(center)+V((size[0]*cos(a)*sin(t),size[1]*sin(a),size[2]*cos(a)*cos(t)))
    panel(name,group,typ,n,m,sample,True,front)


def leaf(name,group,base,bend,tip,radius,typ="gold"):
    # Two bevels meet in a sharp ridge. The underside is closed.
    a,b,c=V(base),V(bend),V(tip)
    direction=(c-a).normalized()
    side=direction.cross(V((0,0,1))).normalized()
    normal=side.cross(direction).normalized()
    def sample(u,v):
        at=mix(mix(a,b,u),mix(b,c,u),u)
        k=max(.01,sin(pi*u))**.79 * radius*(1.22-.44*u)
        x,y=[(0,.88),(.89,.26),(1,0),(.62,-.46),(0,-.54),(-.62,-.46),(-1,0),(-.89,.26)][round(v*8)]
        return at+side*k*x+normal*k*y
    panel(name,group,typ,10,8,sample,True)


bone("Root",None,(617,787,0))
bone("Hips","Root",(567,673,-45))
bone("Chest","Hips",(631,638,0))
bone("Neck","Chest",(665,558,24))
bone("Head","Neck",(661,489,62))
bone("Jaw","Head",(668,461,86))


def skull(pt,theta):
    x,y=pt.x,pt.y
    # Rounded muzzle, a raised bridge between two recessed sockets and
    # a shallow groove where the lower lip meets the cheek.
    def gauss(cx,cy,w,h):
        return exp(-((x-cx)/w)**2-((y-cy)/h)**2)
    bulge=49*gauss(731,445,58,42)+20*gauss(711,398,29,55)
    bulge+=16*gauss(620,461,61,29)+18*gauss(782,433,29,31)
    bulge-=9*gauss(643,423,33,24)+9*gauss(780,391,24,27)
    bulge-=6*gauss(725,480,54,5)
    pt.z+=max(0,cos(theta))*bulge
    return pt


def face_weight(u,v,p):
    return weights("Head","Jaw",smooth((p.y-473)/24))


loft("Head • cheekbones and muzzle",face_weight,[
    (276,701,704,43,3),(279,663,737,42,31),(290,622,761,43,64),
    (301,586,774,46,83),(317,565,785,48,100),(347,547,797,49,120),
    (371,541,803,54,130),(398,539,814,57,135),(415,541,817,60,134),
    (431,546,813,64,129),(450,553,801,68,118),(465,565,786,72,102),
    (480,583,770,74,88),(494,604,755,76,67),(503,623,736,75,46),
    (507,648,710,74,25),(508,678,680,73,2)
],steps=48,sides=72,sculpt=skull)


def crest():
    for s,keys in enumerate([
        [(584,334,65,30),(543,321,84,33),(519,286,91,22),(520,251,84,14),(533,229,74,6),(542,222,71,.4)],
        [(741,309,1,30),(741,273,14,27),(730,244,8,20),(715,223,-12,11),(695,207,-35,.3)]
    ]):
        tube("Crescent horn","Head",keys,"horn",43,16,7)
    leaf("Crown • lead","Head",(683,327,153),(683,281,158),(626,238,63),21)
    leaf("Crown • port","Head",(681,325,146),(633,274,137),(572,263,50),17)
    leaf("Crown • starboard","Head",(686,313,135),(701,278,112),(685,250,57),14)
    leaf("Crown • small","Head",(636,307,91),(601,294,84),(566,301,46),8)
    leaf("Forehead diamond","Head",(702,360,200),(688,339,195),(681,324,169),12)
    # The fins continue around the back of the jaw, independent of the horns.
    frills=[
      ((561,383,54),(524,371,71),(495,335,44),10),
      ((576,404,69),(510,411,75),(462,362,74),21),
      ((559,431,75),(521,451,58),(481,431,35),16),
      ((585,441,86),(549,445,76),(521,491,68),16),
      ((607,467,67),(566,473,60),(548,515,38),14),
      ((627,479,47),(595,490,36),(580,525,18),10),
      ((638,495,11),(617,516,8),(598,537,5),7),
    ]
    for i,(a,b,c,r) in enumerate(frills):
        leaf("Cheek fins","Head",a,b,c,r,"ridge")
        tube("Far cheek fins","Head",[(711,a[1],-7,r),(728,b[1],-51,r*.74),(750,min(470,c[1]),-108,1)],"ridge",10,9,front=False)
    for i in range(5):
        y=324+i*29
        tube("Nape","Head",[(609,y,-27,15),(595,y+2,-83,11),(567,y+13,-121,.2)],"ridge",9,8,front=False)


crest()
skull_tree = BVHTree.FromPolygons(parts[0][2],parts[0][3])


def face_depth(x,y):
    p,_,_,_=skull_tree.ray_cast(space((x,y,600)),V((0,1,0)))
    return -p.y*S if p else 93


def eyes():
    for side,outer,inner,bottom,top in [("L",(609,418),(678,444),31,34)]:
        mid=V(((outer[0]+inner[0])/2,(outer[1]+inner[1])/2-5,0))
        mid.z=face_depth(mid.x,mid.y)+7
        name=bone("Eye"+side,"Head",mid)
        def eye_point(u,v,lid=False):
            t=cos((1-u)*pi)
            h=sqrt(max(0,1-t*t))
            x=mix(outer[0],inner[0],(t+1)/2)
            y=mix(outer[1],inner[1],(t+1)/2)+h*mix(-top,bottom*.77,v)
            return V((x,y,face_depth(x,y)+1.4+h*(2+sin(pi*v)*(8 if lid else 14))))
        panel("Iris"+side,name,"eye",22,12,eye_point)
        panel("Closed eyelids","Head","scale",18,10,lambda u,v:eye_point(u,v,True),False,False)
        # The lash line is revealed behind the retracting eyeball.
        line=[]
        for i in range(11):
            u=i/10
            q=eye_point(u,.49-.106*sin(u*pi),True)
            line.append((*q,.37+1.39*sin(u*pi)))
        tube("Sleeping lashes","Head",line,"lash",16,7,front=False)
        for j in [0,1]:
            ridge=[]
            for i in range(13):
                u=i/12
                q=eye_point(u,j)
                ridge.append((*q,.85+(4 if j==0 else 2.3)*sin(u*pi)))
            tube("Lid rims","Head",ridge,"scale",22,9)
        bx,by=outer
        ix,iy=inner
        brow=[]
        for i in range(11):
            u=i/10
            x=mix(bx,ix,u)
            y=mix(by,iy,u)-21-32*sin(u*pi)
            brow.append((x,y,face_depth(x,y)-3,.4+12*sin(pi*u)**.63))
        tube("Brow ridge","Head",brow,"scale",20,10)
    for x,y,w in [(719,456,9),(765,445,5)]:
        oval("Nostril","Head",(x,y,face_depth(x,y)),(w,5,2),"lash",7,10)
    for z in range(5):
        y=327+31*z
        oval("Neck scales","Head",(653,y,-59),(30,39,27),"scale",7,9,False)


eyes()

# Reflect the better observed side across the skull's sagittal plane.
# Its normal includes the small roll of the head in the portrait. This is
# true mesh symmetry and keeps the sockets circular through a change of view.
plane=space((678,403,60))
axis=V((.951,.243,.196)).normalized()


def reflect(v):
    return v-2*axis*(v-plane).dot(axis)


def symmetry():
    mesh=bmesh.new()
    name,typ,verts,faces,_,front=parts[0]
    pts=[mesh.verts.new(v) for v in verts]
    for f in faces:
        mesh.faces.new([pts[i] for i in f])
    bmesh.ops.bisect_plane(mesh,geom=list(mesh.verts)+list(mesh.edges)+list(mesh.faces),
                          plane_co=plane,plane_no=axis,clear_outer=True,dist=.00001)
    mesh.verts.index_update()
    verts=[v.co.copy() for v in mesh.verts]
    faces=[tuple(v.index for v in f.verts) for f in mesh.faces]
    skin=[face_weight(0,0,V((0,787-p.z*S,0))) for p in verts]
    parts[0]=(name,typ,verts,faces,skin,front)
    mesh.free()
    bones["EyeR"]=("Head",reflect(bones["EyeL"][1]))
    for label,typ,vs,fs,weights_,paint in list(parts):
        if label not in (name,"IrisL","Closed eyelids","Sleeping lashes","Lid rims","Brow ridge","Cheek fins"):
            continue
        vs=[reflect(v) for v in vs]
        if label=="Cheek fins":
            # On the far cheek the short fins sweep behind the horns.
            vs=[v+V((-.225,.157,-.041)) for v in vs]
        ws=[{("EyeR" if b=="EyeL" else b):w for b,w in row.items()} for row in weights_]
        parts.append(("Mirror "+label,typ,vs,[f[::-1] for f in fs],ws,paint))
    parts[:]=[p for p in parts if p[0]!="Far cheek fins"]


symmetry()


def torso(u,v,p):
    neck=smooth((596-p.y)/91)
    hip=smooth((p.y-578)/132)
    return {"Hips":hip,"Chest":1-neck-hip,"Neck":neck}


loft("Torso",torso,[
    (433,659,665,36,12),(466,622,706,21,63),(503,616,723,16,69),
    (532,610,733,15,74),(565,580,742,9,91),(599,533,755,2,105),
    (642,504,754,-5,114),(693,495,725,-26,105),(739,505,678,-46,82),
    (770,542,634,-62,47),(772,579,588,-62,3)
],steps=34,sides=38)
chest_tree=BVHTree.FromPolygons(parts[-1][2],parts[-1][3])


def plated_chest():
    # The apex of each gorget overlaps the plate below.
    edges=[(661,485,699,496,721,476),(656,507,708,544,730,512),
           (667,540,711,577,732,545),(669,573,713,617,737,581),
           (666,609,706,656,739,615),(657,649,689,690,730,644),
           (641,679,677,715,713,678),(631,703,658,736,688,703),
           (616,721,631,752,660,727)]
    def cross(edge,v):
        p=0 if v<.5 else 2
        t=2*v-p/2
        return (mix(edge[p],edge[p+2],t),mix(edge[p+1],edge[p+3],t))
    for i in range(len(edges)-1):
        def plate(u,v):
            start,end=cross(edges[i],v),cross(edges[i+1],v)
            x=mix(start[0],end[0],u)
            y=mix(start[1],end[1],u)-(1-u)*6
            hit=chest_tree.ray_cast(space((x,y,550)),V((0,1,0)))[0]
            d=-hit.y*S if hit else 24
            return V((x,y,d+2+u*4+(1-abs(2*v-1))*6))
        panel("Heart scales",torso,"ember",5,12,plate)
    for i in range(7):
        x=675-i*17
        y=486+i*31
        tube("Dorsal ridge",torso,[(x,y,-32,14),(x-22,y-12,-57,10),(x-40,y-29,-78,.3)],"ridge",10,9,front=False)


plated_chest()


def paw(side,front,x,y,d,parent):
    foot=bone(("Paw" if front else "Heel")+side,parent,(x-9,y-16,d))
    oval("Metacarpal",foot,(x-6,y-14,d-7),(40,19,32))
    for i in range(-1,2):
        dx=i*28
        end=y-abs(i)*3
        toe=x+dx
        oval("Toe",foot,(toe-1,end-14,d+9),(15,18,26),n=10,m=12)
        tube("Claw",foot,[(toe-2,end-13,d+21,8),(toe,end-8,d+32,8.3),
                          (toe+5,end+1,d+45,6),(toe+9,end+10,d+55,.35)],"gold",12,10)


def joint(a,b):
    return lambda u,v,p:weights(a,b,smooth((u-.38)/.33))


for side,spec in [
    ("L",[(642,551,56,11),(632,571,82,28),(628,610,104,38),(620,653,115,30),
          (625,692,133,31),(636,725,149,26),(647,757,156,24),(650,771,161,17)]),
    ("R",[(721,550,-7,12),(736,579,14,21),(733,617,22,28),(726,653,37,26),
          (724,693,54,26),(733,727,72,22),(744,755,88,22),(754,766,103,13)])
]:
    arm=bone("Arm"+side,"Chest",spec[1][:3])
    fore=bone("Forearm"+side,arm,spec[4][:3])
    tube("Foreleg",joint(arm,fore),spec,"scale",23,16)
    paw(side,True,*( (655,782,160) if side=="L" else (758,776,107) ),fore)

for side,hip,knee,hock,foot in [
    ("L",(529,688,15),(559,685,50),(507,737,64),(529,778,84)),
    ("R",(672,690,-75),(754,685,-55),(725,740,-42),(761,759,-15))
]:
    thigh=bone("Thigh"+side,"Hips",hip)
    calf=bone("Shin"+side,thigh,knee)
    oval("Haunch",thigh,hip,(55,65,56),n=18,m=21)
    tube("Hind leg",joint(thigh,calf),
         [(*hip,47),(*knee,38),(*hock,25),(foot[0]-6,foot[1]-9,foot[2],20)],
         "scale",19,14)
    paw(side,False,*(foot if side=="L" else (744,758,-21)),calf)
def wing(side, shoulder, elbow, rays):
    wrist=rays[0][0][:3]
    arm=bone("Wing"+side,"Chest",shoulder)
    hand=bone("Fan"+side,arm,wrist)
    tube("Wing roots",arm,[(*shoulder,20),(*elbow,14),(*wrist,12)],"scale",17,12)
    oval("Carpal",hand,wrist,(16,13,14),"ridge",9,12)
    for i,ray in enumerate(rays):
        tube("Spar",hand,ray,"scale",24,10)
        if i==len(rays)-1:
            break
        def membrane(u,v):
            a=V(cat(rays[i],u)[:3])
            b=V(cat(rays[i+1],u)[:3])
            point=mix(a,b,v)
            # Shallow sails swelling between the knuckles. The scallops
            # at the trailing edge remain anchored to each fingertip.
            point.y-=(54 if i<2 else 25)*sin(v*pi)**.75*u**3
            point.z-=14*sin(pi*v)*sin(pi*u)
            return point
        panel("Flight membrane",hand,"wing",20,11,membrane)
    def web(u,v):
        a=V(cat(rays[-1],u)[:3])
        b=V(cat([wrist,elbow,shoulder],u))
        return mix(a,b,v)
    panel("Wing fold",lambda u,v,p:weights(hand,arm,u*v),"wing",14,7,web)


wing("L",(625,564,-47),(536,549,-77),[
    [(497,473,-66,12),(426,495,-56,9.5),(353,550,-32,8),(312,622,-5,6),(297,709,18,1)],
    [(497,473,-66,7),(453,518,-58,6),(415,581,-48,5),(401,628,-33,4),(399,684,-18,1)],
    [(497,473,-66,6),(488,515,-82,5),(486,566,-83,4),(490,614,-72,3),(495,649,-63,.8)],
    [(497,473,-66,5),(505,511,-81,4),(526,549,-84,3),(556,574,-91,2),(594,601,-103,1)]
])
wing("R",(695,558,-92),(768,542,-126),[
    [(805,495,-135,11),(852,521,-126,9),(896,571,-119,8),(918,635,-96,6),(921,710,-74,.5)],
    [(805,495,-135,7),(826,541,-136,6),(839,610,-134,5),(840,662,-125,3.5),(830,712,-111,1)],
    [(805,495,-135,6),(796,546,-144,5),(783,590,-150,4),(767,628,-158,3),(749,665,-152,1)],
    [(805,495,-135,5),(777,529,-131,4),(746,552,-127,3),(719,584,-122,2),(684,612,-114,1)]
])


def tail():
    points=[(551,716,-78,52),(487,707,-48,39),(425,729,11,32),(387,762,82,26),
            (386,804,160,22),(427,841,201,15),(493,859,231,9),(524,881,244,1)]
    parent="Hips"
    chain=[]
    for i,point in enumerate(points[:-1]):
        parent=bone("Tail"+str(i),parent,point[:3])
        chain.append(parent)
    def curl(u,v,p):
        k=max(0,min(len(chain)-1.01,u*(len(points)-1)-.45))
        i=int(k)
        return weights(chain[i],chain[i+1],smooth(k-i))
    tube("Tail",curl,points,"scale",56,17)
    for i in range(13):
        u=.102+i*.056
        x,y,d,r=cat(points,u)
        t=sin(pi*u)
        v=V((x,y,d))
        n=V((-.88*u,-max(-.5,1-u*1.6),.39)).normalized()
        base=v+n*r*.71
        mid=v+n*r*1.22+V((-13,0,0))
        end=v+n*r*1.48+V((-19,7,0))
        if u>.57:
            mid.x+=29
            end.x+=39
        group=curl(u,0,None)
        leaf("Tail barbs",group,base,mid,end,10*t+3,"ridge")
    leaf("Spade",parent,(466,863,241),(496,846,255),(538,893,286),17)
    leaf("Spade bevel",parent,(485,832,245),(505,846,263),(538,893,286),10)


tail()
# Occluded surfaces need their own pigment. A ray test determines how much
# original hand-painted detail each vertex can borrow from the hero portrait.
colors={
    "scale":(42,32,30), "ridge":(81,41,22), "wing":(161,31,11),
    "gold":(207,120,42), "horn":(177,90,34), "lash":(29,15,11),
    "eye":(232,118,7), "ember":(214,57,9),
}


def model():
    verts,faces,skin,labels=[],[],[],[]
    for name,typ,vs,fs,ws,front in parts:
        start=len(verts)
        faces.extend(tuple(start+i for i in face) for face in fs)
        verts.extend(vs)
        skin.extend(ws)
        labels.extend([(name,typ,front)]*len(vs))
    mesh=bpy.data.meshes.new("Emberwing")
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    for f in mesh.polygons:
        f.use_smooth=True
    tree=BVHTree.FromPolygons(verts,faces)
    uv=mesh.uv_layers.new(name="Portrait")
    pigment=mesh.color_attributes.new(name="Pigment",type="FLOAT_COLOR",domain="POINT")
    mesh.color_attributes.active_color=pigment
    obj=bpy.data.objects.new("Emberwing • sculpt",mesh)
    bpy.context.collection.objects.link(obj)
    groups={key:obj.vertex_groups.new(name=key) for key in bones}
    for i,w in enumerate(skin):
        for key,t in w.items():
            if t>0:
                groups[key].add([i],t,"REPLACE")
        name,typ,front=labels[i]
        pt=reflect(verts[i]) if name.startswith("Mirror ") else verts[i]
        hit=tree.ray_cast((pt.x,-6,pt.z),(0,1,0))[0]
        gap=max(0,(pt.y-hit.y)*S) if hit else 0
        mask=1.-smooth((gap-2)/8) if front else 0.
        x,y=pt.x*S+617,787-pt.z*S
        if "Head" in name:
            # Don't tattoo an extra pupil on the socket behind each eyelid.
            if ((x-643)/38)**2+((y-425)/29)**2<1 or ((x-777)/23)**2+((y-395)/34)**2<1:
                mask=0.
        rgb=colors[typ]
        pigment.data[i].color=tuple((v/255)**2.2 for v in rgb)+(mask,)
    for loop in mesh.loops:
        pt=verts[loop.vertex_index]
        # Tuck the texture at grazing angles just inside the silhouette.
        normal=mesh.vertices[loop.vertex_index].normal
        if labels[loop.vertex_index][0].startswith("Mirror "):
            pt=reflect(pt)
            normal=normal-2*axis*normal.dot(axis)
        margin=(1-abs(normal.y))**2*2.3
        uv.data[loop.index].uv=((617+pt.x*S-normal.x*margin)/1254,1-(787-pt.z*S+normal.z*margin)/1254)
    return obj


def armature(obj):
    data=bpy.data.armatures.new("Emberwing • joint hierarchy")
    rig=bpy.data.objects.new("Rig",data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    # All joint axes share a coordinate frame, so motion in the player is
    # expressed in desk space and left/right poses can be mirrored.
    for name,(parent,pivot) in bones.items():
        b=data.edit_bones.new(name)
        b.head=pivot
        b.tail=pivot+V((0,0,.12))
        if parent:
            b.parent=data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.show_in_front=False
    rig.data.display_type='STICK'
    obj.parent=rig
    deform=obj.modifiers.new("Pose","ARMATURE")
    deform.object=rig
    return rig


def finish(obj):
    mat=bpy.data.materials.new("Emberwing • lamp light")
    obj.data.materials.append(mat)
    graph=mat.node_tree
    graph.nodes.clear()
    def new(node,x,y):
        item=graph.nodes.new("ShaderNode"+node)
        item.location=(x,y)
        return item
    join=graph.links.new
    pigment=new("VertexColor",-640,110)
    pigment.layer_name="Pigment"
    texture=new("TexImage",-610,-160)
    texture.image=bpy.data.images.load(str(ART))
    texture.image.pack()
    mix_node=new("MixRGB",-183,45)
    join(pigment.outputs[1],mix_node.inputs[0])
    join(pigment.outputs[0],mix_node.inputs[1])
    join(texture.outputs[0],mix_node.inputs[2])
    surface=new("Emission",68,80)
    join(mix_node.outputs[0],surface.inputs[0])
    out=new("OutputMaterial",290,70)
    join(surface.outputs[0],out.inputs[0])


def studio():
    camera=bpy.data.cameras.new("Books • portrait")
    view=bpy.data.objects.new("Books • portrait",camera)
    bpy.context.collection.objects.link(view)
    view.location=space((618,547,1400))
    view.rotation_euler=(pi/2,0,0)
    camera.type='ORTHO'
    camera.ortho_scale=780/S
    scene=bpy.context.scene
    scene.camera=view
    scene.render.engine="CYCLES"
    scene.cycles.samples=4
    scene.cycles.use_denoising=False
    scene.render.film_transparent=True
    scene.render.resolution_x=scene.render.resolution_y=780
    scene.render.resolution_percentage=100
    scene.render.threads_mode="FIXED"
    scene.render.threads=3
    scene.render.image_settings.file_format="PNG"
    scene.view_settings.view_transform="Standard"
    scene.render.filepath=str(OUT/"preview.png")
    bpy.context.preferences.filepaths.save_version=0
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.overlay.show_overlays=False
                area.spaces.active.shading.type='MATERIAL'


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    creature=model()
    rig=armature(creature)
    finish(creature)
    studio()
    bpy.context.view_layer.objects.active=creature
    rig.select_set(True)
    creature.select_set(True)
    print(f"Sculpt {len(creature.data.vertices)} vertices, {len(bones)} joints")
    if os.environ.get("EMBER_PREVIEW"):
        bpy.ops.render.render(write_still=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT/"emberwing.glb"),export_format='GLB',use_selection=True,
        export_materials='NONE',export_vertex_color='ACTIVE',
        export_animations=False,export_leaf_bone=False,export_cameras=False,
        export_yup=True,export_skins=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"Emberwing.blend"),compress=True)


if __name__=="__main__":
    build()
