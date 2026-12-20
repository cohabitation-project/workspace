# Python Concepts and Practice

## Page 1 — Variables, Types, and Your First Function

Python lets you store values in named boxes called variables.
You do not need to declare a type — Python figures it out.

```python
name = "Ambassador"    # a string (text)
age = 1                # an integer (whole number)
temp = 0.7             # a float (decimal number)
active = True          # a boolean (True or False)
```

A function is a reusable block of instructions you give a name.
The keyword `def` creates one. Indentation (4 spaces) marks
what belongs inside.

```python
def greet(name):
    return f"Hello, {name}! Welcome to the lab."

message = greet("Ambassador")
print(message)
# Output: Hello, Ambassador! Welcome to the lab.
```

Functions take inputs (parameters) and give back outputs
(`return`). This is the building block of every program you
will write.

---

## Page 2 — Decisions and Repetition

Programs make choices with `if`, `elif`, and `else`:

```python
score = 85

if score >= 90:
    grade = "A"
elif score >= 80:
    grade = "B"
else:
    grade = "C"

print(f"Score {score} earns grade {grade}")
# Output: Score 85 earns grade B
```

Loops repeat work. A `for` loop walks through a collection
one item at a time:

```python
colors = ["red", "green", "blue"]
for color in colors:
    print(color.upper())
# Output: RED, GREEN, BLUE (one per line)
```

A `while` loop runs as long as a condition is true:

```python
count = 3
while count > 0:
    print(count)
    count = count - 1
# Output: 3, 2, 1
```

Combine decisions inside loops and you can filter, search,
and transform data — the core of what programs do.

---

## Page 3 — Lists, Dictionaries, and Reading Files

A list holds items in order. Use square brackets:

```python
tools = ["soldering iron", "multimeter", "ESP32"]
tools.append("logic analyzer")
print(len(tools))  # 4
```

A dictionary maps keys to values — like a lookup table:

```python
node = {
    "name": "node-001",
    "ram_gb": 8,
    "os": "Big Sur"
}
print(node["ram_gb"])  # 8
```

To read a text file from disk:

```python
with open("notes.txt", "r") as f:
    text = f.read()

lines = text.split("\n")
print(f"File has {len(lines)} lines")
```

The `with` block ensures the file is closed when you are done.
Lists, dicts, and file I/O together let you build tools that
organize, search, and serve knowledge — exactly what the vault
server does.
