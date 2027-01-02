// One browser tab owns one lab. No libc or allocator is needed for WebAssembly.
#ifdef __wasm__
#define API(name) extern "C" __attribute__((export_name(#name)))
extern "C" double exp(double) __attribute__((import_module("math"),import_name("exp")));
extern "C" double log(double) __attribute__((import_module("math"),import_name("log")));
#else
#include <cmath>
#define API(name) extern "C"
#endif
#include "numerics/dot.hpp"

namespace {
constexpr int MaxPoints = 256, MaxWidth = 10, MaxLayers = 4;
struct Sample { double x, y, label; };
Sample points[MaxPoints];
int count, kind, activation, layers, k, widths[MaxLayers];
double weights[MaxLayers][MaxWidth][MaxWidth+1], outputs[MaxLayers][MaxWidth];
double grad[MaxLayers][MaxWidth][MaxWidth+1], delta[MaxLayers][MaxWidth];
unsigned state;
double random_weight() {
    state = 1664525u * state + 1013904223u;
    return double(state >> 8) / 8388608.0 - 1;
}
double sigmoid(double z) { return 1 / (1 + exp(-z)); }
double activate(double z) {
    if (activation == 1) return z > 0 ? z : 0;
    if (activation == 2) return sigmoid(z);
    return 2 * sigmoid(2*z) - 1;
}
double derivative(double a) {
    if (activation == 1) return a > 0 ? 1 : 0;
    if (activation == 2) return a * (1-a);
    return 1 - a*a;
}
double nearest(double x, double y) {
    double distance[15], label[15];
    int used = 0;
    for (int i=0; i<count; ++i) {
        double dx = x - points[i].x, dy = y - points[i].y;
        double d = dx*dx + dy*dy;
        int j=used;
        while (j>0 && distance[j-1] > d) {
            if (j<k) { distance[j]=distance[j-1]; label[j]=label[j-1]; }
            --j;
        }
        if (j<k) { distance[j]=d; label[j]=points[i].label; }
        if (used<k) ++used;
    }
    double votes = 0;
    for (int i=0; i<used; ++i) votes += label[i];
    return used ? votes / used : 0.5;
}
}

// Modes: 0 MLP, 1 logistic, 2 k-NN, 3 linear regression.
// A layer stores its bias in the last column, after the input coefficients.
API(reset) int reset(int mode,int h1,int h2,int act,int neighbors,unsigned seed) {
    if(mode<0 || mode>3 || h1<1 || h1>MaxWidth || h2<0 || h2>MaxWidth ||
       act<0 || act>2 || neighbors<1 || neighbors>15) return 0;
    kind=mode; activation=act; k=neighbors; state=seed; count=0;
    layers=kind==0 ? (h2 ? 4 : 3) : 2;
    widths[0]=kind==3 ? 1 : 2;
    widths[1]=h1; widths[2]=h2; widths[layers-1]=1;
    for(int l=1;l<layers;++l)
        for(int j=0;j<widths[l];++j)
            for(int i=0;i<=widths[l-1];++i)
                weights[l][j][i]=random_weight()*(i==widths[l-1] ? 0.15 : 1.0);
    return 1;
}
API(add) int add(double x,double y,double label) {
    if(count>=MaxPoints) return 0;
    points[count++]={x,y,label};
    return 1;
}
API(weight) double weight(int l,int j,int i) {
    if(l<=0 || l>=layers || j<0 || j>=widths[l] || i<0 || i>widths[l-1]) return 0;
    return weights[l][j][i];
}
API(predict) double predict(double x,double y) {
    if(kind==2) return nearest(x,y);
    outputs[0][0]=x; outputs[0][1]=y;
    for(int l=1;l<layers;++l) {
        const int n=widths[l-1];
        for(int j=0;j<widths[l];++j) {
            double z=weights[l][j][n];
            for(int i=0;i<n;++i) z+=outputs[l-1][i]*weights[l][j][i];
            outputs[l][j]=l==layers-1 ? (kind==3 ? z : sigmoid(z)) : activate(z);
        }
    }
    return outputs[layers-1][0];
}
API(value) double value(int l,int j) {
    return l>=0 && l<layers && j>=0 && j<widths[l] ? outputs[l][j] : 0;
}
API(loss) double loss() {
    double sum=0;
    for(int s=0;s<count;++s) {
        auto p=points[s];
        double a=predict(p.x,p.y);
        if(kind==3) sum+=(a-p.label)*(a-p.label);
        else {
            double prob=p.label>0.5 ? a : 1-a;
            sum-=log(prob<1e-12 ? 1e-12 : prob);
        }
    }
    return count ? sum/count : 0;
}
// Full-batch gradient of the mean training loss. Sigmoid + binary cross entropy gives delta = p - y.
void gradients() {
    for(int l=1;l<layers;++l)
        for(int j=0;j<widths[l];++j)
            for(int i=0;i<=widths[l-1];++i) grad[l][j][i]=0;
    for(int s=0;s<count;++s) {
        auto p=points[s];
        double error=predict(p.x,p.y)-p.label;
        delta[layers-1][0]=kind==3 ? 2*error : error;
        for(int l=layers-1;l>=1;--l) {
            for(int j=0;j<widths[l];++j) {
                if(l<layers-1) {
                    double back=0;
                    for(int t=0;t<widths[l+1];++t)
                        back+=weights[l+1][t][j]*delta[l+1][t];
                    delta[l][j]=back*derivative(outputs[l][j]);
                }
                for(int i=0;i<widths[l-1];++i)
                    grad[l][j][i]+=delta[l][j]*outputs[l-1][i];
                grad[l][j][widths[l-1]]+=delta[l][j];
            }
        }
    }
}
bool valid_weight(int l,int j,int i) {
    return l>0 && l<layers && j>=0 && j<widths[l] && i>=0 && i<=widths[l-1];
}
API(train) void train(double rate) {
    if(kind==2 || !count || !(rate>0 && rate<=1)) return;
    gradients();
    for(int l=1;l<layers;++l)
        for(int j=0;j<widths[l];++j)
            for(int i=0;i<=widths[l-1];++i)
                weights[l][j][i]-=rate*grad[l][j][i]/count;
}
// Backpropagation's derivative of the mean training loss with respect to one weight.
// Index i == widths[l-1] selects the bias. The weights do not change.
API(gradient) double gradient(int l,int j,int i) {
    if(kind==2 || !count || !valid_weight(l,j,i)) return 0;
    gradients();
    return grad[l][j][i]/count;
}
// Set one weight, for example to nudge it by epsilon for a numerical derivative.
API(set_weight) int set_weight(int l,int j,int i,double v) {
    if(!valid_weight(l,j,i)) return 0;
    weights[l][j][i]=v;
    return 1;
}

namespace {
constexpr int MaxItems=20;
struct Event { int left, right, action, values[MaxItems]; };
Event events[512];
int data[MaxItems], size, steps;
void record(int i,int j,int action) {
    auto &e=events[steps++];
    e.left=i; e.right=j; e.action=action;
    for(int m=0;m<size;++m) e.values[m]=data[m];
}
void swap_at(int i,int j) {
    int tmp=data[i]; data[i]=data[j]; data[j]=tmp;
    record(i,j,1);
}
}
API(item) void item(int index,int x) {
    if(index>=0 && index<MaxItems) data[index]=x;
}
// Each frame exposes two indices, a state code and the complete array.
API(frame) int frame(int index,int field) {
    if(index<0 || index>=steps) return -1;
    auto &e=events[index];
    if(field==-3) return e.action;
    if(field==-2) return e.left;
    if(field==-1) return e.right;
    return field>=0 && field<size ? e.values[field] : -1;
}
API(trace) int trace(int algorithm,int n,int target) {
    steps=0;
    if(n<1 || n>MaxItems || algorithm<0 || algorithm>4) return 0;
    size=n;
    record(-1,-1,0);
    if(algorithm>=3) {
        int lo=0,hi=n-1;
        while(lo<=hi) {
            int mid=algorithm==3 ? lo : lo+(hi-lo)/2;
            record(mid,mid,2);
            if(data[mid]==target) { record(mid,mid,3); return steps; }
            if(algorithm==3 || data[mid]<target) lo=mid+1;
            else hi=mid-1;
        }
        record(-1,-1,4);
        return steps;
    }
    for(int p=0;p<n-1;++p) {
        if(algorithm==0) {
            bool changed=false;
            for(int i=1;i<n-p;++i) {
                record(i-1,i,2);
                if(data[i-1]>data[i]) { swap_at(i-1,i); changed=true; }
            }
            if(!changed) break;
        } else if(algorithm==1) {
            int best=p;
            for(int i=p+1;i<n;++i) {
                record(best,i,2);
                if(data[i]<data[best]) best=i;
            }
            if(best!=p) swap_at(p,best);
        } else {
            for(int i=p+1;i>0;--i) {
                record(i-1,i,2);
                if(data[i-1]<=data[i]) break;
                swap_at(i-1,i);
            }
        }
    }
    record(-1,-1,5);
    return steps;
}

// Dot-product precision experiment. Inputs, kernels and the exact reference come from
// numerics/dot.hpp, the same code the native benchmark uses. Call prepare(dataset, n) once,
// outside any timed loop, then time kernel(variant, n) with the same n.
namespace {
constexpr int capacity=1<<20;
float f1[capacity],f2[capacity];
double d1[capacity],d2[capacity];
int prepared;
}
API(prepare) int prepare(int dataset=0,int n=0) {
    if(n<=0 || n>capacity) n=capacity;
    if(dataset<0 || dataset>=hkl::dot::dataset_count) dataset=0;
    hkl::dot::fill(dataset,f1,f2,hkl::dot::index_t(n));
    for(int i=0;i<n;++i) { d1[i]=f1[i]; d2[i]=f2[i]; }
    prepared=n;
    return n;
}
// Variants: 0 FP32, 1 FP64, 2 FP32 inputs with an FP64 sum. Each adds in index order.
API(kernel) double kernel(int variant,int n) {
    if(n<0 || n>prepared) return __builtin_nan("");
    const auto m=hkl::dot::index_t(n);
    if(variant==0) return hkl::dot::dot_f32(f1,f2,m);
    if(variant==1) return hkl::dot::dot_f64(d1,d2,m);
    if(variant==2) return hkl::dot::dot_mixed(f1,f2,m);
    return __builtin_nan("");
}
// Kept for existing callers: bits 32 or 64.
API(benchmark) double benchmark(int bits,int n) {
    if(n<1 || n>capacity || n>prepared) return 0;
    return kernel(bits==32 ? 0 : 1,n);
}
API(reference) double reference(int n) {
    return n>=0 && n<=prepared ? hkl::dot::reference(f1,f2,hkl::dot::index_t(n)) : __builtin_nan("");
}
API(magnitude) double magnitude(int n) {
    return n>=0 && n<=prepared ? hkl::dot::magnitude(f1,f2,hkl::dot::index_t(n)) : __builtin_nan("");
}
// Read one prepared input (vector 0 is x, 1 is y) so tests can check the data independently.
API(input) double input(int vector,int i) {
    if(i<0 || i>=prepared) return __builtin_nan("");
    return vector==0 ? f1[i] : f2[i];
}
// Multiply a 2x2 matrix by a vector and select a row.
API(transform) double transform(double a,double b,double c,double d,double x,double y,int row) {
    return row==0 ? a*x+b*y : c*x+d*y;
}
