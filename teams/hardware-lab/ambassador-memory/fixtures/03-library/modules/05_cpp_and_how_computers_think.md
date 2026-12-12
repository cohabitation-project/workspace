# C++ and How Computers Think

## Page 1 — Compiled vs. Interpreted and Static Types

Python reads your code line by line at runtime — it is
*interpreted*. C++ works differently: a *compiler* translates
your entire program into machine code before it runs. The
result is a binary file the CPU executes directly.

This is why C++ programs are fast. The compiler catches type
errors early, because every variable must declare its type:

```cpp
#include <iostream>
#include <string>

int main() {
    std::string name = "Ambassador";
    int ram_gb = 8;
    double temperature = 0.7;

    std::cout << name << " has "
              << ram_gb << " GB RAM" << std::endl;
    return 0;
}
```

Compile and run:
```
g++ -o hello hello.cpp
./hello
```

Static typing means the compiler knows every variable's size
and layout before the program starts. This eliminates an
entire class of runtime surprises.

---

## Page 2 — References, Stack, and Heap

When a function is called, its local variables live on the
*stack* — fast memory that is freed automatically when the
function returns.

```cpp
void greet() {
    int x = 42;  // lives on the stack
}  // x is gone here
```

For data that must outlive a function, you use the *heap* —
slower but persistent until you free it. Modern C++ uses
smart pointers so you rarely manage this by hand.

A *reference* (`&`) lets a function access a variable without
copying it:

```cpp
void double_it(int& value) {
    value = value * 2;
}

int main() {
    int n = 5;
    double_it(n);
    // n is now 10 — no copy was made
    return 0;
}
```

Stack vs. heap and references vs. copies are the mental model
that separates C++ from higher-level languages. Once you see
it, you understand why C++ gives precise control over memory.

---

## Page 3 — Why C++ Powers llama.cpp and Embedded Hardware

`llama.cpp` runs large language models on consumer hardware.
It is written in C++ (and C) for three reasons:

1. **Direct memory control.** A 7-billion-parameter model
   needs every byte placed deliberately. C++ lets the
   programmer map model weights into memory with no overhead.

2. **SIMD and hardware intrinsics.** C++ can call CPU
   instructions (AVX2, ARM NEON) that process multiple numbers
   in a single clock cycle — critical for matrix math.

3. **No garbage collector.** Python pauses to clean up memory.
   C++ never pauses unexpectedly, so token generation stays
   smooth and predictable.

Embedded systems (ESP32, Arduino, robotics controllers) also
use C++ because they have kilobytes of RAM, not gigabytes.
Every allocation matters, and there is no operating system to
fall back on.

When you read Ambassador's inference logs and see tokens
arriving at a steady pace, that is C++ doing what it does
best: turning limited hardware into reliable intelligence.
