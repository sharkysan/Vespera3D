import bpy,numpy as np
D=bpy.data
def get(d,name='co',n=3):
 v=np.empty(len(d)*n,np.float32);d.foreach_get(name,v);return v.reshape(-1,n)
def coords(d,name='co'):return get(d,name)*[1000,-1000,1000]
o=next(o for o in D.objects if o.type=='MESH' and len(o.data.vertices)==48947)
cap=D.objects['Chignon  •  twist'];groom=D.objects['Chignon  •  strands']
q={}
for k in o.data.shape_keys.key_blocks:q[k.name]=coords(k.data)
for ob,prefix in ((o,'F'),(cap,'H'),(D.objects['Nightfall  /  Accessory'],'M')):
 m=ob.data;print(ob.name,len(m.vertices))
 q[prefix]=coords(m.vertices)
 i=np.empty(len(m.loops),'i4');m.loops.foreach_get('vertex_index',i)
 for lay in m.uv_layers:
  uv=np.zeros((len(m.vertices),2));uv[i]=get(lay.data,'uv',2);q[prefix+lay.name]=uv
 for a in m.attributes:
  if a.data_type=='FLOAT' and a.domain=='POINT':q[prefix+a.name]=get(a.data,'value',1).ravel()
 m.calc_loop_triangles();t=np.empty(len(m.loop_triangles)*3,'i4');m.loop_triangles.foreach_get('vertices',t)
 q[prefix+'ind']=t.reshape(-1,3)
q['strands']=coords(groom.data.position_data,'vector').reshape(-1,38,3)
q['radius']=get(groom.data.attributes['radius'].data,'value',1).reshape(-1,38)*1000
np.savez('bridge.npz',**q)
