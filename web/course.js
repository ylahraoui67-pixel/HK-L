// One exercise per lesson. Rows contain the arguments followed by the expected value.
// Progress is stored by array position, so keep existing lessons in place and add new ones at the end.
// Each id names a lesson permanently; tests/web.cjs pins the id at every position.
const course = [
  {
    id:'functions', group:'C foundations', name:'From values to functions', lab:'visualizer',
    intro:'A function names a calculation. Give it inputs, return a value, then try a different input without rewriting the calculation.',
    ar:'الدالة كتجمع عملية فبلاصة وحدة. كتدخل ليها الأعداد وكتردّ ليك النتيجة. جرّب تبدّل العدد الأول وشوف واش نفس القاعدة كتبقى خدامة.',
    example:'int twice(int x) {\n    return 2 * x;\n}\n// twice(4) returns 8',
    task:'Return the total of two inputs.', args:'a,b', fn:'total', answer:'a + b', hint:'Use the addition operator between the two parameter names.',
    tests:[[3,5,8],[-2,1,-1],[0,0,0],[12,-12,0]]
  },
  {
    id:'arrays-pointers', group:'C foundations', name:'Arrays and pointers', lab:'visualizer',
    intro:'An array stores values next to each other. Its first element has index 0. A pointer to that element lets a function read the array without copying it. Stay inside its length.',
    ar:'أول خانة فالجدول عندها الرقم صفر. إلا كانو 4 خانات، آخر رقم هو 3. المؤشر كيدلّك على فين كيبدا الجدول فالذاكرة.',
    example:'int a[] = {4, 7, 9};\nint *p = a;\n// p[1] and *(p + 1) both give 7',
    task:'For a non-empty array of length n, return the last valid index.',args:'n',fn:'last_index',answer:'n - 1',hint:'Start counting at zero. A single element has index 0.',
    tests:[[1,0],[3,2],[8,7],[100,99]]
  },
  {
    id:'bubble-sort', group:'Algorithms', name:'Sorting neighbors', lab:'visualizer',
    intro:'Bubble sort compares adjacent numbers. Swap them only when they are out of order. After the first pass the largest value is at the right edge. A pass with no swaps ends the sort.',
    ar:'قارن كل جوج أعداد جايين حدّ بعضياتهم. إلا كان اللي فاليسار كبر من اللي فاليمين بدّلهم. فآخر الدورة كيوصل أكبر عدد للّخر. قارنها مع Selection وInsertion فالرسوم.',
    example:'if (a[i] > a[i + 1]) {\n    int tmp = a[i];\n    a[i] = a[i + 1];\n    a[i + 1] = tmp;\n}',
    task:'Return 1 if two neighbors must swap for ascending order, or 0 otherwise.',args:'left,right',fn:'swap_needed',answer:'left > right',hint:'A strict comparison leaves equal neighbors in order.',
    tests:[[5,1,1],[1,5,0],[4,4,0],[-1,-2,1]]
  },
  {
    id:'binary-search', group:'Algorithms',name:'Searching a sorted array',lab:'visualizer/4',
    intro:'Linear search tries one element at a time. Binary search uses a sorted array and tests the middle. If that value is too small, the next range begins one place to its right.',
    ar:'البحث الثنائي خاصّو جدول مرتّب. شوف الوسط وقارنو بالعدد اللي كتقلّب عليه. إلا كان الوسط صغير حيد النصف اللي فاليسار مع الوسط وكمل.',
    example:'// Inclusive indices [2, 7]\nint mid = 2 + (7 - 2) / 2;  // 4\n// Integer division drops the fraction.',
    task:'Compute the lower middle index between lo and hi, inclusive.',args:'lo,hi',fn:'middle',answer:'lo + (hi - lo) / 2',hint:'Add half the distance to the starting index. This exercise uses integer division.',
    tests:[[0,9,4],[2,7,4],[3,3,3],[4,8,6]]
  },
  {
    id:'dot-products', group:'Math for AI',name:'Vectors and dot products',lab:'benchmarks',
    intro:'A vector is an ordered set of values. Multiply matching entries of two vectors and add the products to get a single score. This is the operation behind a weighted prediction.',
    ar:'خد جوج لوائح بنفس الطول. ضرب كل عنصر فاللي مقابل ليه وجمع النتائج. هاد العملية هي اللي كيديرها العصبون قبل ما يزيد الانحياز.',
    example:'// [2, 3] dot [4, -1]\ndouble score = 2 * 4 + 3 * (-1);  // 5',
    task:'Compute the dot product of [x, y] and [a, b].',args:'x,y,a,b',fn:'dot2',answer:'x * a + y * b',hint:'The first pair is x and a. The second is y and b.',
    tests:[[2,3,4,-1,5],[0,1,2,3,3],[-1,4,1,2,7],[2,5,-3,0,-6]]
  },
  {
    id:'matrices', group:'Math for AI',name:'Matrix transformations',lab:'playground',
    intro:'A matrix can produce several scores at once. Each row takes a dot product with the input. With two rows and a two-element vector, the result is another two-element vector.',
    ar:'المصفوفة فيها سطور. كل سطر كيحسب نتيجة وحدة مع نفس المدخلات. جرّب تبدّل شي رقم لتحت وشوف شنو تبدّل فالنتيجة.',
    example:'// Matrix rows [1, 2] and [3, 4]\n// Input [2, 3] gives [8, 18].',
    task:'For rows [1, 2] and [3, 4], return the second output for input [x, y].',args:'x,y',fn:'second_row',answer:'3 * x + 4 * y',hint:'Use only the coefficients in the second row.',
    tests:[[2,3,18],[1,0,3],[0,1,4],[-1,2,5]]
  },
  {
    id:'gradients', group:'Math for AI',name:'Gradients and learning rate',lab:'playground/3',
    intro:'The derivative tells you how a small change to a parameter changes the loss. For a squared error, doubling the signed error gives the slope with respect to the prediction. Move against that slope to reduce the loss.',
    ar:'المشتقة كتعطيك اتجاه التغيير. باش تنقص الخطأ، تحرّك فالجهة المعاكسة. معامل التعلّم كيتحكم فحجم الخطوة. إلا كانت كبيرة بزاف تقدر تفوت الحل.',
    example:'// Loss = (w - 3)², starting at w = 1\ndouble slope = 2 * (1 - 3);  // -4\ndouble next = 1 - 0.1 * slope;  // 1.4',
    task:'Return the updated weight after one gradient descent step.',args:'w,rate,slope',fn:'step',answer:'w - rate * slope',hint:'Subtract the learning rate times the slope from the old weight.',
    tests:[[1,.1,-4,1.4],[2,.5,4,0],[-1,.25,-2,-.5],[2,.1,0,2]]
  },
  {
    id:'linear-regression', group:'Machine learning',name:'Linear regression',lab:'playground/3',
    intro:'A line predicts a continuous value. The weight sets its slope and the bias moves it up or down. Training adjusts both to reduce the average squared distance between predictions and labels.',
    ar:'كنحاولو نلقاو خط قريب للنقط. الوزن كيتحكم فالميل والانحياز كيطلع الخط أو كيهبطو. فالتجربة راقب المتوسط ديال مربّعات الأخطاء كيفاش كينقص.',
    example:'double prediction = 2 * 3 + 1;  // 7\ndouble error = prediction - 8;  // -1\ndouble squared = error * error;  // 1',
    task:'Predict the value on a line with weight w, input x and bias b.',args:'w,x,b',fn:'line',answer:'w * x + b',hint:'Multiply first, then shift by the bias.',
    tests:[[2,3,1,7],[0,2,-1,-1],[-1,4,2,-2],[.5,2,1,2]]
  },
  {
    id:'logistic', group:'Machine learning',name:'Logistic classification',lab:'playground/1',
    intro:'Logistic regression passes a weighted score through a sigmoid to give a probability from 0 to 1. A score of zero becomes 0.5. Its straight boundary works for linearly separable data. Try it on XOR next.',
    ar:'السيغمويد كتحول النتيجة لاحتمال بين صفر وواحد. إلا وصل الاحتمال للنصف كنختارو الصنف 1. جرّب نفس النموذج مع XOR وراقب حدود الخط المستقيم.',
    example:'double p = 1 / (1 + exp(-score));\n// score = 0 gives p = 0.5',
    task:'Return class 1 when p is at least 0.5 and class 0 otherwise.',args:'p',fn:'classify',answer:'p >= 0.5',hint:'Include the exact threshold with >=.',
    tests:[[.1,0],[.5,1],[.51,1],[0,0],[1,1]]
  },
  {
    id:'knn', group:'Machine learning',name:'K-nearest neighbors',lab:'playground/2',
    intro:'KNN stores labeled points. To classify a new position, find the k closest points and take a majority vote. Squared distances give the same ranking as distances and skip the square root.',
    ar:'كنشوفو أقرب الجيران للنقطة الجديدة، وناخدو الصنف اللي عندو أصوات أكثر. بدّل عدد الجيران وشوف كيفاش كتتبدّل المناطق.',
    example:'// Neighbors with labels 1, 0, 1\ndouble vote = (1 + 0 + 1) / 3.0;  // 0.667',
    task:'Return squared distance to the origin for a point [x, y].',args:'x,y',fn:'distance2',answer:'x*x + y*y',hint:'Square each coordinate separately before adding.',
    tests:[[3,4,25],[2,0,4],[-1,3,10],[0,0,0]]
  },
  {
    id:'activations', group:'Neural networks',name:'Neurons and activations',lab:'playground',
    intro:'A neuron combines input values, weights and a bias. A nonlinear activation lets a network bend a decision boundary. ReLU passes positive scores unchanged and turns negative scores into zero.',
    ar:'العصبون كيضرب كل مُدخل فالوزن ديالو وكيزيد الانحياز. من بعد كتجي دالة التفعيل. ReLU كتحافظ على العدد الموجب وكترد السالب صفر.',
    example:'double z = w * x + bias;\ndouble a = z > 0 ? z : 0;',
    task:'Implement the ReLU activation of a score z.',args:'z',fn:'relu',answer:'z > 0 ? z : 0',hint:'Use condition ? value_if_true : value_if_false.',
    tests:[[-3,0],[.5,.5],[0,0],[4,4]]
  },
  {
    id:'backprop', group:'Neural networks',name:'Backpropagation',lab:'playground',
    intro:'A forward pass computes a prediction. Backpropagation works from the loss toward the input using the chain rule. For an output sigmoid and binary cross-entropy, the gradient of a weight equals prediction minus label, times that weight’s input.',
    ar:'فالأول كنحسبو التوقع. من بعد كنرجعو من الخطأ للور باش نعرفو مساهمة كل وزن. فهاد المثال ضرب الفرق بين التوقع والحقيقة فالمُدخل.',
    example:'// p = 0.8, label = 1, input = 3\ndouble gradient = (0.8 - 1) * 3;  // -0.6',
    task:'Return the output weight gradient for one example.',args:'p,label,x',fn:'gradient',answer:'(p - label) * x',hint:'Keep the sign. The error can be negative.',
    tests:[[.8,1,3,-.6],[.25,0,4,1],[.5,1,-2,1],[.9,0,0,0]]
  },
  {
    id:'deep-layers', group:'Deep learning',name:'Stacking hidden layers',lab:'playground',
    intro:'An MLP feeds one layer’s outputs into the next. For XOR, compare a straight logistic boundary with two hidden layers and tanh. Reset and vary the width. More parameters can improve a fit, but training accuracy alone cannot measure generalization.',
    ar:'الشبكة العميقة كتمرّر خرج الطبقة للطبقة اللي من بعدها. جرّب XOR بجوج طبقات وقارنو بالانحدار اللوجستي. النجاح على بيانات التدريب ما كيضمنش النجاح على بيانات جديدة.',
    example:'// A dense layer with 2 inputs and 4 units\n// has 8 weights and 4 biases = 12 parameters.',
    task:'Count trainable parameters for a dense layer with n inputs and m neurons, each with one bias.',args:'n,m',fn:'parameters',answer:'(n + 1) * m',hint:'Each neuron needs n weights plus its own bias.',
    tests:[[2,4,12],[1,1,2],[6,4,28],[4,1,5]]
  },
  {
    id:'precision-timing', group:'Performance',name:'Precision and timing',lab:'benchmarks',
    intro:'Lower precision uses fewer bytes per value. That can help when memory limits throughput, but arithmetic, browser overhead and rounding also matter. Compare several runs at the same size before making a claim.',
    ar:'FP32 كياخد 4 بايت وFP64 كياخد 8. قارن نفس العملية بنفس عدد العناصر وعاود القياس. الحجم الأصغر بوحدو ما كيضمنش السرعة.',
    example:'// Two FP32 vectors, each with 1024 elements\nint bytes = 2 * 1024 * 4;  // 8192',
    task:'Return the input bytes for two vectors, each with n elements of width bits.',args:'n,bits',fn:'input_bytes',answer:'2 * n * bits / 8',hint:'One byte contains eight bits. Count both vectors.',
    tests:[[1024,32,8192],[1,64,16],[4,32,32],[16,64,256]]
  },
  {
    id:'precision-experiment', group:'Performance', name:'When is lower precision faster?', lab:'benchmarks',
    intro:'FP32 stores each value in half the bytes of FP64. That only saves time when moving bytes or filling vector lanes is the limit. A plain dot-product loop adds every product into one running sum, so each addition waits for the previous one. Numerical error is a separate question: it depends on the format and on how the running sum grows.',
    ar:'FP32 كياخد نص البايتات ديال FP64. ولكن هادشي كيربّح الوقت غير إلا كان المشكل فنقل البايتات ولا فعدد الخانات فالسجل. الحلقة العادية كتجمع كلشي فمتغير واحد، وكل جمع كيتسنى اللي قبلو. الدقة سؤال آخر: إلا كبر المجموع الجزئي ومن بعد تلغى، FP32 يقدر يضيّع النتيجة كاملة.',
    worked:'Worked timing example: compiled for an Apple M1 with -O3, the plain loop multiplies four FP32 values at once but still adds them one by one into the same register. Each addition waits about three cycles, so the native loop measured 0.94 ns per element for both FP32 and FP64, from 16,384 to 4,194,304 elements. A vector kernel with independent partial sums removed that chain; then FP32 ran about twice as fast as FP64, because a 128-bit register holds four FP32 values and only two FP64 values.',
    example:'// Worked accuracy example. FP32 has a 24-bit significand.\nfloat big = 16777216.0f;  // 2^24\nfloat s = 0.0f;\ns += big * 1.0f;          // 16777216\ns += 1.0f * 1.0f;         // 16777217 needs 25 bits: s stays 16777216\ns += -big * 1.0f;         // 0\n// Exact answer 1, FP32 answer 0: relative error 100%.\n// FP64 stores 2^24 + 1 exactly and returns 1.',
    predict:{
      question:'Before you measure: in the plain loop in this browser, how will FP32 compare with FP64 at 1,024 elements and at 1,048,576 elements?',
      options:['FP32 faster at both sizes','About the same at 1,024, FP32 faster at 1,048,576','About the same at both sizes','FP64 faster at both sizes']
    },
    task:'Return the error measure: err / ref when ref is not zero, otherwise err / scale. Here err is the absolute error, ref is the size of the exact result and scale is the sum of |x_i * y_i|.',
    args:'err,ref,scale', fn:'error_measure', answer:'ref != 0 ? err / ref : err / scale', hint:'Use ?: and test ref != 0 first, so you never divide by a zero reference.',
    tests:[[.002,4,8,.0005],[.5,0,100,.005],[0,2,3,0],[3,0,6,.5],[1,.5,9,2]]
  }
];
