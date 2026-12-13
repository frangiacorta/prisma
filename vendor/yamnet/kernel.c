// YAMNet CPU inference for the browser. NHWC, no libc, no audio buffers.
// zig cc -target wasm32-freestanding -O3 -msimd128 -ffast-math -nostdlib -Wl,--no-entry -Wl,--export-memory -o kernel-v1.wasm kernel.c
static float x[48*32*64], y[48*32*32], embedding[1024], scores[264];
static float weights[3650000];
static int sizes[]={32,64,128,128,256,256,512,512,512,512,512,512,1024,1024};
static int strides[]={2,1,2,1,2,1,2,1,1,1,1,1,2,1};
#define api(n) __attribute__((export_name(#n)))
api(input) float *input(){return x;}
api(output) float *output(){return scores;}
api(features) float *features(){return embedding;}
api(model) float *model(){return weights;}
static inline float relu(float x){return x>0?x:0;}
static float *dense(float *restrict z,float *restrict dst,float *restrict w,int cells,int in,int out,int activate){
 float *b=w;w+=out;
 for(int s=0;s<cells;s++){
  for(int j=0;j<out;j++)dst[j]=b[j];
  for(int i=0;i<in;i++){
   float v=z[i];if(v==0)continue;
   float *row=w+i*out;
   for(int j=0;j<out;j++)dst[j]+=row[j]*v;
  }
  if(activate)for(int j=0;j<out;j++)dst[j]=relu(dst[j]);
  dst+=out;z+=in;
 }
 return w+in*out;
}
api(run) int run(){
 float *p=weights;
 int h=96,w=64,c=1;
 for(int layer=0;layer<14;layer++){
  int stride=strides[layer],out=sizes[layer],n=layer?c:out;
  float *b=p;p+=n;
  // TF SAME uses the extra element on the bottom and right for stride 2.
  for(int i=0;i<h/stride;i++)for(int j=0;j<w/stride;j++){
   float *r=y+(i*(w/stride)+j)*n;
   for(int k=0;k<n;k++)r[k]=b[k];
   for(int u=0;u<3;u++)for(int v=0;v<3;v++){
    int a=stride*i+u-(stride==1),d=stride*j+v-(stride==1);
    if(a<0||d<0||a>=h||d>=w)continue;
    float *z=x+(a*w+d)*c,*f=p+(u*3+v)*n;
    if(layer)for(int k=0;k<n;k++)r[k]+=f[k]*z[k];
    else for(int k=0;k<n;k++)r[k]+=f[k]*z[0];
   }
   for(int k=0;k<n;k++)r[k]=relu(r[k]);
  }
  p+=n*9;h/=stride;w/=stride;
  if(layer)p=dense(y,x,p,h*w,c,out,1);
  else for(int i=0;i<h*w*out;i++)x[i]=y[i];
  c=out;
 }
 for(int j=0;j<1024;j++){
  float s=0;for(int i=0;i<h*w;i++)s+=x[i*1024+j];
  embedding[j]=s/(h*w);
 }
 return dense(embedding,scores,p,1,1024,264,0)-weights;
}
