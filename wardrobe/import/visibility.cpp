// Offline visibility bake in bind space. Input is the actual studio draw list.
// g++ -O3 -fopenmp -std=c++17 visibility.cpp -o visibility
// Run visibility /path/to/a/photometry/buffer/directory
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <string>
#include <vector>
#include <iostream>
using namespace std;
template<class T> vector<T> read(string s){
  ifstream f(s,ios::binary|ios::ate);
  if(!f||size_t(f.tellg())%sizeof(T))throw runtime_error(s);
  vector<T> v(f.tellg()/sizeof(T));f.seekg(0);f.read((char*)v.data(),sizeof(T)*v.size());return v;
}
struct V {
  float x,y,z;
  float at(int i)const{return i==0?x:i==1?y:z;}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator*(float b)const{return {x*b,y*b,z*b};}
  V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
};
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V unit(V v){return v*(1.f/sqrtf(max(1e-14f,dot(v,v))));}
struct Vertex {V p,n;float uv[7];};
struct Tri {V a,b,c,mid;};
struct Node {
  V lo{1e6,1e6,1e6},hi{-1e6,-1e6,-1e6};
  int first=0,end=0,l=-1,r=-1;
  void extend(V a){
    lo={min(lo.x,a.x),min(lo.y,a.y),min(lo.z,a.z)};
    hi={max(hi.x,a.x),max(hi.y,a.y),max(hi.z,a.z)};
  }
};
vector<Tri> tris;
vector<Node> tree;
int build(int first,int end){
  Node s;
  for(int i=first;i<end;i++){
    auto &t=tris[i];s.extend(t.a);s.extend(t.a+t.b);s.extend(t.a+t.c);
  }
  int node=tree.size();tree.push_back(s);
  if(end-first<=7){tree[node].first=first;tree[node].end=end;return node;}
  V length=s.hi-s.lo;
  int k=length.x>length.y?0:1;if(length.z>length.at(k))k=2;
  int mid=(first+end)/2;
  nth_element(tris.begin()+first,tris.begin()+mid,tris.begin()+end,[=](const Tri&a,const Tri&b){return a.mid.at(k)<b.mid.at(k);});
  int l=build(first,mid),r=build(mid,end);
  tree[node].l=l;tree[node].r=r;return node;
}
float trace(V p,V d,float range){
  int todo[64]={0},n=1;
  const V inv={1.f/d.x,1.f/d.y,1.f/d.z};
  while(n){
    auto &s=tree[todo[--n]];
    V a=(s.lo-p)*inv,b=(s.hi-p)*inv;
    float start=max(max(0.f,min(a.x,b.x)),max(min(a.y,b.y),min(a.z,b.z)));
    float end=min(min(range,max(a.x,b.x)),min(max(a.y,b.y),max(a.z,b.z)));
    if(end<start)continue;
    if(s.l>=0){todo[n++]=s.l;todo[n++]=s.r;continue;}
    for(int i=s.first;i<s.end;i++){
      auto &t=tris[i];V h=cross(d,t.c),o=p-t.a;
      float det=dot(t.b,h);if(fabsf(det)<1e-9f)continue;
      float u=dot(o,h)/det;if(u<0||u>1)continue;
      V v=cross(o,t.b);
      float w=dot(d,v)/det;if(w<0||u+w>1)continue;
      float dist=dot(t.c,v)/det;if(dist>.05f&&dist<range)range=dist;
    }
  }
  return range;
}
int main(int argc,char**argv){
  if(argc!=2)return 1;
  string s=string(argv[1])+"/";
  auto v=read<Vertex>(s+"v");auto ix=read<uint32_t>(s+"idx");auto ink=read<uint8_t>(s+"ink");
  vector<uint8_t> active(v.size()),output(v.size());
  for(size_t i=0;i<ix.size();i+=3){
    for(int j=0;j<3;j++)active.at(ix[i+j])=1;
    V a=v[ix[i]].p,b=v[ix[i+1]].p,c=v[ix[i+2]].p;
    if((ink[ix[i]]&15)==11||dot(cross(b-a,c-a),cross(b-a,c-a))<1e-11f)continue;
    tris.push_back({a,b-a,c-a,(a+b+c)*(1.f/3)});
  }
  build(0,tris.size());
  vector<float> occ(v.size());
  #pragma omp parallel for schedule(dynamic,128)
  for(int i=0;i<int(v.size());i++){
    int mat=ink[i]&15;
    if(!active[i]||mat==10||mat==11)continue;
    V normal=unit(v[i].n);
    V right=unit(cross(normal,fabs(normal.z)<.8?V{0,0,1}:V{1,0,0}));
    V up=cross(normal,right);
    float scale=mat==4?27:v[i].p.y<520?49:84;
    V origin=v[i].p+normal*(mat==4?1.8f:.48f);
    float w=0,value=0,phase=((i*2654435761u)>>16)*.0000958738f;
    int count=mat==4?20:v[i].p.y<550?84:48;
    for(int j=0;j<count;j++){
      float phi=phase+j*2.39996323f,r2=(.5f+j)/count;
      V d=normal*sqrtf(1-r2)+(right*cosf(phi)+up*sinf(phi))*sqrtf(r2);
      float weight=1-.42f*d.y;
      float distance=trace(origin,d,scale);
      value+=weight*(1-distance/scale);w+=weight;
    }
    occ[i]=value/w;
  }
  for(int pass=0;pass<3;pass++){
    vector<float> sum(v.size()),count(v.size());
    for(size_t i=0;i<ix.size();i+=3)for(int k=0;k<3;k++){
      int a=ix[i+k],b=ix[i+(k+1)%3];
      float w=max(0.f,dot(v[a].n,v[b].n));
      sum[a]+=w*occ[b];sum[b]+=w*occ[a];count[a]+=w;count[b]+=w;
    }
    for(size_t i=0;i<v.size();i++)if(count[i]>0)occ[i]=.41f*occ[i]+.59f*sum[i]/count[i];
  }
  for(size_t i=0;i<v.size();i++)output[i]=clamp(int(occ[i]*255+.5f),0,255);
  ofstream f(s+"occlusion",ios::binary);f.write((char*)output.data(),output.size());
  cout<<s<<" baked "<<tris.size()<<" triangles\n";
}
