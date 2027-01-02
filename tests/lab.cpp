#include <cmath>
#include <iostream>
#include "../core/lab.cpp"

#define CHECK(condition) do { if (!(condition)) { std::cerr << "Failed: " #condition "\n"; return 1; } } while(false)
// Recover the numerical derivative from the expected updated weight.
double old_minus(int l, int j, int i, double rate, const double (&numeric)[MaxLayers][MaxWidth][MaxWidth+1]) {
    return (weights[l][j][i] - numeric[l][j][i]) / rate;
}
// Check the actual full-batch update against a numerical derivative of the loss.
bool gradient_check(int second_width, int act) {
    reset(0, 3, second_width, act, 3, 42);
    add(.2, .7, 1);
    add(.4, -.8, 0);
    add(-.7, -.3, 1);
    constexpr double epsilon = 1e-5;
    constexpr double rate = .1;
    decltype(weights) numeric{};
    for (int l = 1; l < layers; ++l) {
        for (int j = 0; j < widths[l]; ++j) {
            for (int i = 0; i <= widths[l-1]; ++i) {
                double &w = weights[l][j][i];
                const double old = w;
                w = old + epsilon;
                const double plus = loss();
                w = old - epsilon;
                const double minus = loss();
                w = old;
                numeric[l][j][i] = old - rate * (plus - minus) / (2 * epsilon);
            }
        }
    }
    // The exported gradient must match the same central difference.
    for (int l = 1; l < layers; ++l)
        for (int j = 0; j < widths[l]; ++j)
            for (int i = 0; i <= widths[l-1]; ++i)
                if (!(std::abs(old_minus(l, j, i, rate, numeric) - gradient(l, j, i)) < 1e-8))
                    return false;
    train(rate);
    for (int l = 1; l < layers; ++l)
        for (int j = 0; j < widths[l]; ++j)
            for (int i = 0; i <= widths[l-1]; ++i)
                if (!(std::abs(weights[l][j][i] - numeric[l][j][i]) < 1e-7))
                    return false;
    return true;
}

int main() {
    for (int act = 0; act < 3; ++act) {
        CHECK(gradient_check(0, act));
        CHECK(gradient_check(2, act));
    }
    CHECK(!reset(0,11,4,0,3,42));
    reset(0,3,0,0,3,42); add(.2,.7,1);
    CHECK(set_weight(1,0,2,.5) && weight(1,0,2)==.5 && !set_weight(1,0,3,1) && !set_weight(3,0,0,1));
    for (int algorithm=0;algorithm<3;++algorithm) {
        for(int i=0;i<20;++i) item(i,19-i);
        int last=trace(algorithm,20,0)-1;
        CHECK(last<512 && frame(last,-3)==5);
        for(int i=0;i<20;++i) CHECK(frame(last,i)==i);
    }
    for(int a=3;a<=4;++a) {
        CHECK(frame(trace(a,20,7)-1,-3)==3);
        CHECK(frame(trace(a,20,30)-1,-3)==4);
    }
    CHECK(!trace(1,21,0));
    CHECK(transform(1,2,3,4,2,3,1)==18);
    prepare();
    CHECK(std::abs(benchmark(32,5)-benchmark(64,5))<1.e-6);
    CHECK(benchmark(64,(1<<20)+1)==0);
    CHECK(prepare(2,1001)==1001 && reference(1001)==0 && kernel(1,1001)!=0);
    CHECK(reference(1001)==hkl::dot::reference(f1,f2,1001));
    CHECK(kernel(0,1002)!=kernel(0,1002));   // beyond the prepared length: NaN
    reset(3,4,3,0,3,42);
    for(int x=-1;x<=1;x++) add(x,0,2*x+1);
    for(int i=0;i<100;i++) train(.1);
    CHECK(loss()<1.e-8);
    reset(2,4,3,0,3,42);
    add(0,0,0); add(1,1,1); add(1,0,1); add(-1,-1,0);
    CHECK(predict(1,1)>0.6);
    reset(1,4,3,0,3,42);
    add(-1,0,0); add(1,0,1);
    for(int i=0;i<100;i++) train(.3);
    CHECK(loss()<.05);
    for(int act=0;act<3;++act) {
        reset(0,6,4,act,3,42);
        for(int x : {-1,1}) for(int y : {-1,1}) add(x,y,x*y>0);
        double before=loss();
        for(int i=0;i<400;i++) train(.2);
        CHECK(loss()<before);
        if(act==0) CHECK(loss()<.05);
    }
    std::cout << "Lab tests passed\n";
}
