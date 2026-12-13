import matplotlib
matplotlib.use('Agg')
from matplotlib import pyplot as plt
from matplotlib.patches import Rectangle, Circle
from math import *
from pathlib import Path
W,H=203.2,317.5
x,y=91.6,143.75
R=50
a=atan2(y,x)-pi/2
L=hypot(x,y,R)
def angle(u,v):
    return degrees(atan2(v,u)-acos((u*u+v*v+R*R-L*L)/(2*R*hypot(u,v)))-a)
angles=[angle(x+i/10,y+j/10) for i in range(-200,201) for j in range(-200,201)]
def minimum(s):
    u,v,t=x+s*20,y+s*20,a+s*pi/4
    return (u*u+v*v-x*x-y*y)/(2*(u*cos(t)+v*sin(t)))
print(max(minimum(-1),minimum(1)),L,min(angles),max(angles))
assert -45<min(angles)<max(angles)<45
ink='#203333'; gray='#536666'; orange='#be481b'; green='#167256'
fig=plt.figure(figsize=(12,8),facecolor='#fafaf7')
def label(x,y,s,size=12,c=ink,b=False):
    fig.text(x,y,s,fontsize=size,color=c,weight='bold' if b else 'normal')
def panel(bounds,xlim,ylim):
    ax=fig.add_axes(bounds)
    ax.set(xlim=xlim,ylim=ylim,aspect='equal')
    ax.axis('off')
    return ax
def line(ax,p,q,c=gray,w=1.4,ls='-',z=2):
    ax.plot(*zip(p,q),color=c,lw=w,ls=ls,zorder=z)
def dot(ax,p,r,c):
    ax.add_patch(Circle(p,r,fc=c,ec=ink,lw=1,zorder=6))
def arm(ax,p,q,w):
    line(ax,p,q,ink,w+2,z=4)
    line(ax,p,q,'#fabe78',w,z=5)
    dot(ax,p,3,'#fff1b4')
    dot(ax,q,1.65,'white')
def dim(ax,p,q,txt,where,rot=0,c=gray):
    ax.annotate('',xy=p,xytext=q,arrowprops=dict(arrowstyle='<->',shrinkA=0,shrinkB=0,color=c))
    ax.text(*where,txt,ha='center',va='center',rotation=rot,color=c,weight='bold',fontsize=11)
label(.045,.93,'String Draw   /   Complete box layout',23,ink,True)
label(.045,.88,'Top view at neutral   •   All dimensions in millimetres   •   Strings run directly from each arm tip to the pencil',11,gray)
label(.045,.81,'01    Mirror the four arms',14,ink,True)
ax=panel([.02,.035,.405,.75],(-33,W+15),(H+35,-30))
ax.add_patch(Rectangle((0,0),W,H,fc='#f1ecdf',ec='#777a60',lw=3))
ax.add_patch(Rectangle((0,57.15),W,W,fc='white',ec='#b0b6ac'))
ax.add_patch(Rectangle((W/2-20,H/2-20),40,40,fc='#e0f4ea',ec=green,lw=1.6))
for sx in (1,-1):
    for sy in (1,-1):
        p=(W/2-sx*x,H/2-sy*y)
        q=(p[0]+sx*R*cos(a),p[1]+sy*R*sin(a))
        ax.add_patch(Rectangle((p[0]-10,p[1]-10 if sy==1 else p[1]-31),20,41,fc=ink))
        line(ax,q,(W/2,H/2))
        arm(ax,p,q,7)
dot(ax,(W/2,H/2),4,orange)
ax.text(W/2+26,H/2+3,'40 × 40',ha='left',color=green,weight='bold')
ax.text(W/2,247,'8 × 8 in paper',ha='center',color=gray,bbox=dict(facecolor='white',edgecolor='none',pad=2))
ax.text(W/2,26,'57.15 mm top margin',ha='center',color=gray,fontsize=8)
ax.text(W/2,H-22,'57.15 mm bottom margin',ha='center',color=gray,fontsize=8)
ax.annotate('Each string 177.6 mm at home',xy=(50,0),xytext=(W/2,64),
            ha='center',fontsize=8.5,color=gray,
            bbox=dict(facecolor='white',edgecolor='none',pad=2),
            arrowprops=dict(arrowstyle='->',color=gray))
ax.text(W/2,H/2+44,'Pencil at (101.6, 158.75)',ha='center',color=ink,fontsize=8.5,
        bbox=dict(facecolor='white',edgecolor='none',pad=1))
dim(ax,(-12,0),(-12,H),'317.5',(-23,H/2),90)
dim(ax,(0,H+18),(W,H+18),'203.2',(W/2,H+29))
label(.46,.81,'02    Top-left servo, enlarged',14,ink,True)
b=panel([.445,.275,.53,.52],(-17,99),(27,-57))
b.add_patch(Rectangle((0,0),110,40,fc='#f1ecdf',ec='#777a60',lw=2))
b.add_patch(Rectangle((0,5),20,41,fc=ink))
def tip(t):return (10+R*cos(t),15+R*sin(t))
arc=[tip(a-pi/4+pi*i/200) for i in range(101)]
p=(10,15);q=tip(a)
for end in (arc[0],arc[-1]):line(b,p,end,orange,1.2,'--')
b.plot(*zip(*arc),color=orange,lw=1.5,ls='--')
arm(b,p,q,21)
line(b,q,(q[0]+(W/2-q[0])*.22,q[1]+(H/2-q[1])*.22))
def shift(p):return (p[0]+sin(a)*7,p[1]-cos(a)*7)
dim(b,shift(p),shift(q),'50 mm',(25,-8),-degrees(a),orange)
line(b,(14,15),(47,15),gray,.9,':')
b.text(33,12,'32.5°',size=11,weight='bold')
b.text(25,-40,'90° available sweep',color=orange,weight='bold',size=12)
b.text(25,-34.5,'Dashed lines show both limits',color=gray,size=10)
b.annotate('String hole',xy=q,xytext=(62,-19),arrowprops=dict(arrowstyle='->',color=ink),weight='bold',zorder=7)
b.text(65,12,'String to pencil',color=gray,size=10)
b.text(65,5,'Box rim',color='#64684a',size=10)
b.annotate('Shaft',xy=p,xytext=(-15,22),arrowprops=dict(arrowstyle='->',color=ink),weight='bold',zorder=7)
label(.46,.23,'Measure from the shaft centre to the hole centre.',12,ink,True)
label(.46,.185,'Shaft spacing    183.2 across × 287.5 down',11,gray)
label(.46,.153,'At home, the A hole is 42.2 right and 26.9 up.',11,gray)
label(.46,.122,'Mirror the arm angle at the other three corners.',11,gray)
label(.46,.08,'Mount arms and strings above the rim.',13,orange,True)
label(.46,.04,'Direct ties only   •   No wrap or fixed eyelets   •   Reference drawing',10,gray)
for ext in ('svg','png'):
    fig.savefig(Path(__file__).with_name('arm-layout.'+ext),dpi=125)
