// ============================================================
//  Question bank — core: families, file sets, tester generators
// ============================================================
const C = String.raw;
const BANK = [];        // questions
const FAMILIES = [];    // {id, title, type, blurb}
function FAM(id, title, type, blurb) { FAMILIES.push({ id, title, type, blurb }); }
function Q(o) { BANK.push(o); return o; }
const TODO_MARK = '// ======================= TODO =======================';

// ---------------- IntList: a singly linked list of ints (head pointer only) ----------------
const IL_NODE_H = C`#ifndef INTNODE_H
#define INTNODE_H

// One cell of an IntList: a value and the address of the next cell.
// The last cell has next == nullptr.
struct IntNode {
    int data;
    IntNode* next;

    IntNode(int value, IntNode* after = nullptr) : data(value), next(after) {}
};

#endif
`;
const IL_ERR_H = C`#ifndef EMPTYLISTERROR_H
#define EMPTYLISTERROR_H

// Thrown by popFront() when the list has no elements.
class EmptyListError {};

#endif
`;
const IL_H = C`#ifndef INTLIST_H
#define INTLIST_H

#include "IntNode.h"
#include "EmptyListError.h"

// A singly linked list of ints. head points at the first cell (nullptr when empty).
// There is no tail pointer and no size counter: walk the cells when you need them.
class IntList {
public:
    // ---------- provided (already written in IntList.cpp) ----------
    IntList();
    IntList(const IntList& other);
    IntList& operator=(const IntList& other);
    ~IntList();

    void pushBack(int value);              // append at the end
    void insertAt(int index, int value);   // 0 <= index <= length
    int popFront();                        // remove + return the first value; EmptyListError if empty
    void eraseAt(int index);               // 0 <= index < length
    int at(int index) const;
    void setAt(int index, int value);
    void print() const;                    // [3, 1, 4]   or   []

    // ---------- practice functions ----------
    int size() const;
    bool contains(int value) const;
    int lastIndexOf(int value) const;
    bool isSorted() const;
    bool operator==(const IntList& other) const;
    void dropLast(int k);
    void removeRange(int start, int count);
    void addSorted(int value);
    void insertAfterEach(int target, int value);
    void doubleEach();
    void removeAll(int value);
    void removeDuplicates();
    void removeOddIndices();
    void reverse();
    void reverseBetween(int m, int n);
    void reverseInGroups(int k);
    void swapPairs();
    void rotateLeft(int k);
    void moveMinToFront();
    void absorb(IntList& other);
    void interleave(IntList& other);
    void moveOddIndices(IntList& other);
    void partition(int x);
    void splitHalf(IntList& other);
    int kthFromEnd(int k) const;
    int middle() const;
    bool isPalindrome();

private:
    IntNode* head;
};

#endif
`;
const IL_GIVEN = C`#include <iostream>
#include "IntList.h"

using namespace std;

// ---------- provided ----------

IntList::IntList() : head(nullptr) {}

IntList::IntList(const IntList& other) : head(nullptr) {
    *this = other;
}

IntList& IntList::operator=(const IntList& other) {
    if (this == &other)
        return *this;
    while (head != nullptr)
        popFront();
    IntNode** slot = &head;                 // where the next copied cell goes
    for (IntNode* p = other.head; p != nullptr; p = p->next) {
        *slot = new IntNode(p->data);
        slot = &(*slot)->next;
    }
    return *this;
}

IntList::~IntList() {
    while (head != nullptr)
        popFront();
}

void IntList::pushBack(int value) {
    IntNode** slot = &head;
    while (*slot != nullptr)
        slot = &(*slot)->next;
    *slot = new IntNode(value);
}

void IntList::insertAt(int index, int value) {
    IntNode** slot = &head;
    for (int i = 0; i < index; i++)
        slot = &(*slot)->next;
    *slot = new IntNode(value, *slot);
}

int IntList::popFront() {
    if (head == nullptr)
        throw EmptyListError();
    IntNode* old = head;
    int value = old->data;
    head = old->next;
    delete old;
    return value;
}

void IntList::eraseAt(int index) {
    IntNode** slot = &head;
    for (int i = 0; i < index; i++)
        slot = &(*slot)->next;
    IntNode* victim = *slot;
    *slot = victim->next;
    delete victim;
}

int IntList::at(int index) const {
    IntNode* p = head;
    while (index-- > 0)
        p = p->next;
    return p->data;
}

void IntList::setAt(int index, int value) {
    IntNode* p = head;
    while (index-- > 0)
        p = p->next;
    p->data = value;
}

void IntList::print() const {
    cout << "[";
    for (IntNode* p = head; p != nullptr; p = p->next)
        cout << p->data << (p->next != nullptr ? ", " : "");
    cout << "]" << endl;
}
`;
const IL_SIZE = C`
int IntList::size() const {
    int n = 0;
    for (IntNode* p = head; p != nullptr; p = p->next)
        n++;
    return n;
}
`;
function intListFiles(stub, sol, o = {}) {
  const extra = o.withSize ? IL_SIZE : '';
  return [
    { name: 'IntList.cpp', starter: IL_GIVEN + extra + '\n' + TODO_MARK + '\n\n' + stub, solution: IL_GIVEN + extra + '\n' + TODO_MARK + '\n\n' + sol + '\n' },
    { name: 'IntList.h', locked: true, src: IL_H },
    { name: 'IntNode.h', locked: true, src: IL_NODE_H },
    { name: 'EmptyListError.h', locked: true, src: IL_ERR_H },
  ];
}
function ilTest(name, list, call, o = {}) {
  let c = '    IntList list;\n';
  for (const v of list) c += `    list.pushBack(${v});\n`;
  if (o.other) { c += '    IntList other;\n'; for (const v of o.other) c += `    other.pushBack(${v});\n`; }
  if (o.ret) c += `    cout << boolalpha << "returned: " << list.${call} << endl;\n`;
  else c += `    list.${call};\n`;
  c += '    cout << "list:  "; list.print();\n';
  if (o.other) c += '    cout << "other: "; other.print();\n';
  return { name, code: c };
}

// ---------------- Node<T> free functions (bare struct, no constructor) ----------------
const NODE_H = C`#ifndef NODE_H
#define NODE_H

// A bare node: a value and the next pointer. There is NO dummy node.
// No constructor: create with  Node<T>* n = new Node<T>;  then set data AND next.
template <typename T>
struct Node {
    T data;
    Node* next;
};

#endif
`;
function nodeFiles(stub, sol) {
  return [
    { name: 'solution.h', starter: '#include "Node.h"\n#include <iostream>\nusing namespace std;\n\n' + stub, solution: '#include "Node.h"\n#include <iostream>\nusing namespace std;\n\n' + sol + '\n' },
    { name: 'Node.h', locked: true, src: NODE_H },
  ];
}
function mkList(name, vals, T = 'int') {
  if (!vals.length) return `    Node<${T}>* ${name} = nullptr;\n`;
  return `    ${T} ${name}_v[] = {${vals.join(', ')}};\n    Node<${T}>* ${name} = makeList(${name}_v, ${vals.length});\n`;
}

// ---------------- DList (int, dummy head + tail) ----------------
const DLL_H = C`#ifndef DLIST_H
#define DLIST_H

struct DNode {
    int data;
    DNode* prev;
    DNode* next;
    DNode(int d = 0, DNode* p = nullptr, DNode* n = nullptr)
        : data(d), prev(p), next(n) {}
};

// empty list:  head <-> tail          (both are DUMMY nodes, they hold no data)
// non-empty:   head <-> 3 <-> 7 <-> 1 <-> tail
class DList {
public:
    DList();                     // creates and links the two dummies
    ~DList();
    int size() const;
    void build(const int a[], int n);   // test helper: appends a[0..n-1]
    void print() const;                 // forward via next AND backward via prev

    void insertAt(int index, int value);
    void removeAt(int index);
    void moveToFront(int value);
    void swapWithNext(int index);
    bool isPalindrome() const;
    int sumBetween(int from, int to) const;
    void reverse();
    void removeDuplicates();
    void splice(int index, DList& other);
    void reverseRange(int i, int j);
    void drillInsertBefore(int index, int value);
    void drillUnlink(int index);
    void drillMoveToBack(int index);
    // sorted lists (ascending), still with both dummies
    void insertSorted(int value);
    bool removeFirst(int value);
    int removeBetween(int lo, int hi);
    void mergeFrom(DList& other);
    void splitAlternate(DList& a, DList& b);
    void drillInsertSorted(int value);
    void drillInsertSortedBack(int value);
    bool drillRemoveLastLess(int x);
    DList(const DList& rhs);
    DList& operator=(const DList& rhs);

private:
    DNode* head;   // dummy
    DNode* tail;   // dummy
};

#endif
`;
const DLL_GIVEN = C`#include <iostream>
#include "DList.h"
using namespace std;

// ======================= //
//       IMPLEMENTED       //
// ======================= //

DList::DList() {
    head = new DNode;
    tail = new DNode;
    head->next = tail;
    tail->prev = head;
}

DList::~DList() {
    DNode* p = head;
    while (p != nullptr) {
        DNode* n = p->next;
        delete p;
        p = n;
    }
}

int DList::size() const {
    int n = 0;
    for (DNode* p = head->next; p != tail; p = p->next)
        n++;
    return n;
}

void DList::build(const int a[], int n) {
    for (int i = 0; i < n; i++) {
        DNode* x = new DNode(a[i], tail->prev, tail);
        tail->prev->next = x;
        tail->prev = x;
    }
}

void DList::print() const {
    cout << "head";
    for (DNode* p = head->next; p != tail; p = p->next)
        cout << " <-> " << p->data;
    cout << " <-> tail   | backward:";
    for (DNode* p = tail->prev; p != head; p = p->prev)
        cout << " " << p->data;
    cout << endl;
}
`;
function dllFiles(stub, sol) {
  return [
    { name: 'DList.cpp', starter: DLL_GIVEN + '\n' + TODO_MARK + '\n\n' + stub, solution: DLL_GIVEN + '\n' + TODO_MARK + '\n\n' + sol + '\n' },
    { name: 'DList.h', locked: true, src: DLL_H },
  ];
}
function dllTest(name, list, call, o = {}) {
  let c = '    DList d;\n';
  if (list.length) c += `    int a[] = {${list.join(', ')}};\n    d.build(a, ${list.length});\n`;
  if (o.ret) c += `    cout << boolalpha << "returned: " << d.${call} << endl;\n`; else c += `    d.${call};\n`;
  c += '    d.print();\n';
  return { name, code: c };
}

// ---------------- restricted ADT ----------------
const STACK_IF = C`// GIVEN INTERFACE — you may use ONLY these members (there is NO size()).
#include "StackException.h"
template <class T>
class Stack {
public:
    Stack();
    bool isEmpty() const;
    void push(const T& newValue);
    T pop();          // removes and returns the top; throws StackException if empty
    T peek() const;   // returns the top;             throws StackException if empty
};
`;
const QUEUE_IF = C`// GIVEN INTERFACE — you may use ONLY these members (there is NO size()).
#include "QueueException.h"
template <class T>
class Queue {
public:
    Queue();
    bool isEmpty() const;
    void enqueue(const T& newValue);
    T dequeue();      // removes and returns the front; throws QueueException if empty
    T peek() const;   // returns the front;               throws QueueException if empty
};
`;
function adtFiles(stub, sol, o = {}) {
  const inc = '#include <iostream>\n#include "Stack.h"\n#include "Queue.h"\nusing namespace std;\n\n';
  const f = [{ name: 'solution.h', starter: inc + (o.given || '') + stub, solution: inc + (o.given || '') + sol + '\n' }];
  if (o.stack !== false) f.push({ name: 'Stack.h', locked: true, noload: true, src: STACK_IF });
  if (o.queue !== false) f.push({ name: 'Queue.h', locked: true, noload: true, src: QUEUE_IF });
  return f;
}
function mkS(name, vals, T = 'int') { let c = `    Stack<${T}> ${name};\n`; for (const v of vals) c += `    ${name}.push(${lit(v)});\n`; return c; }
function mkQ(name, vals, T = 'int') { let c = `    Queue<${T}> ${name};\n`; for (const v of vals) c += `    ${name}.enqueue(${lit(v)});\n`; return c; }
function lit(v) { return typeof v === 'string' ? (v.length === 1 ? `'${v}'` : JSON.stringify(v)) : String(v); }

// ---------------- HW-style Exception.h ----------------
const HW_EXC = C`#ifndef EXCEPTION_H
#define EXCEPTION_H

#include <iostream>
#include <exception>
#include <string>

class EmptyCollectionException : public std::exception {
public:
    EmptyCollectionException() : message("Collection is empty") {}
    virtual ~EmptyCollectionException() throw() {}
    virtual const char* what() const throw() { return message.c_str(); }
private:
    std::string message;
};

class IndexOutOfRangeException : public std::exception {
public:
    IndexOutOfRangeException() : message("Index is out of range") {}
    virtual ~IndexOutOfRangeException() throw() {}
    virtual const char* what() const throw() { return message.c_str(); }
private:
    std::string message;
};

class FullCollectionException : public std::exception {
public:
    FullCollectionException() : message("Collection is full") {}
    virtual ~FullCollectionException() throw() {}
    virtual const char* what() const throw() { return message.c_str(); }
private:
    std::string message;
};

#endif // EXCEPTION_H
`;
const HANDOUT_EXC = C`#ifndef STACK_QUEUE_EXCEPTION_H
#define STACK_QUEUE_EXCEPTION_H
#include <string>
using namespace std;

class StackException {           // carries a message, read it with what()
public:
    StackException(const string& err) { error = err; }
    const char* what() const { return error.c_str(); }
    string error;
};

class QueueException {           // carries a message, read it with what()
public:
    QueueException(const string& err) { error = err; }
    const char* what() const { return error.c_str(); }
    string error;
};

#endif
`;
// one statement per line; each wrapped so an exception prints instead of terminating
function opsCode(lines, excTypes) {
  return lines.map(l => {
    if (l.startsWith('!')) return '    ' + l.slice(1) + '\n';   // raw statement (declarations etc.)
    return `    try { ${l} } ` + excTypes.map(t => `catch (${t}& e) { cout << "${t}" << endl; }`).join(' ') + '\n';
  }).join('');
}
// ============================================================
//  Question bank — linked lists (algorithms on a given class)
// ============================================================
const IL = (o) => Q(Object.assign({ type: 'algo', style: 'lab', files: intListFiles(o.stub, o.sol, o), support: 'none' }, o));

// ---------- Family: traversal ----------
FAM('list-walk', 'Walking a list', 'algo', 'One walker, head to NULL. Counting, searching, comparing.');
IL({ id: 'list-size', fam: 'list-walk', title: 'size()', target: 'size',
  desc: 'Return the number of elements in the list.',
  stub: 'int IntList::size() const\n{\n    /* TODO */\n}\n',
  sol: C`int IntList::size() const
{
    int count = 0;
    IntNode* curr = head;
    while (curr != NULL) {
        count++;
        curr = curr->next;
    }
    return count;
}`,
  hints: ['Single walker pattern: a pointer that starts at head and moves with curr = curr->next until it becomes NULL.', 'Keep a counter; increment it once per node visited. The loop condition is curr != NULL (not curr->next != NULL, which would miss the last node).', 'int count = 0;\nIntNode* curr = head;\nwhile (curr != NULL) {\n    ____;\n    curr = ____;\n}\nreturn count;'],
  tests: [ilTest('empty list', [], 'size()', { ret: 1 }), ilTest('one element', [7], 'size()', { ret: 1 }), ilTest('five elements', [1, 2, 3, 4, 5], 'size()', { ret: 1 })] });
IL({ id: 'list-contains', fam: 'list-walk', title: 'contains(value)', target: 'contains', withSize: true,
  desc: 'Return <code>true</code> if <code>value</code> occurs in the list, otherwise <code>false</code>.',
  stub: 'bool IntList::contains(int value) const\n{\n    /* TODO */\n}\n',
  sol: C`bool IntList::contains(int value) const
{
    for (IntNode* curr = head; curr != NULL; curr = curr->next)
        if (curr->data == value)
            return true;
    return false;
}`,
  hints: ['Single walker with an early exit.', 'Return true as soon as a node matches; only after the loop ends (the walker reached NULL) can you return false.', 'for (IntNode* curr = head; curr != NULL; curr = curr->next)\n    if (____)\n        return true;\nreturn ____;'],
  tests: [ilTest('empty', [], 'contains(3)', { ret: 1 }), ilTest('found at head', [3, 1, 2], 'contains(3)', { ret: 1 }), ilTest('found at back', [1, 2, 3], 'contains(3)', { ret: 1 }), ilTest('missing', [1, 2, 3], 'contains(4)', { ret: 1 })] });
IL({ id: 'list-lastIndexOf', fam: 'list-walk', title: 'lastIndexOf(value)', target: 'lastIndexOf', withSize: true,
  desc: 'Return the index (0-based) of the <b>last</b> occurrence of <code>value</code>, or <code>-1</code> if it does not occur.',
  stub: 'int IntList::lastIndexOf(int value) const\n{\n    /* TODO */\n}\n',
  sol: C`int IntList::lastIndexOf(int value) const
{
    int index = 0, last = -1;
    for (IntNode* curr = head; curr != NULL; curr = curr->next) {
        if (curr->data == value)
            last = index;
        index++;
    }
    return last;
}`,
  hints: ['Walker + index counter. You cannot stop early: a later occurrence may exist.', 'Keep "last = -1" and overwrite it with the current index every time the data matches. Increment the index for every node.', 'int index = 0, last = -1;\nfor (IntNode* curr = head; curr != NULL; curr = curr->next) {\n    if (curr->data == value)\n        ____;\n    ____;\n}\nreturn last;'],
  tests: [ilTest('empty', [], 'lastIndexOf(1)', { ret: 1 }), ilTest('several matches', [1, 2, 1, 3], 'lastIndexOf(1)', { ret: 1 }), ilTest('first element', [4, 5, 6], 'lastIndexOf(4)', { ret: 1 }), ilTest('last element', [4, 5, 6], 'lastIndexOf(6)', { ret: 1 }), ilTest('missing', [1, 2, 3], 'lastIndexOf(9)', { ret: 1 })] });
IL({ id: 'list-isSorted', fam: 'list-walk', title: 'isSorted()', target: 'isSorted',
  desc: 'Return <code>true</code> if the list is in non-decreasing order. Empty and one-element lists are sorted.',
  stub: 'bool IntList::isSorted() const\n{\n    /* TODO */\n}\n',
  sol: C`bool IntList::isSorted() const
{
    if (head == NULL) return true;
    for (IntNode* p = head; p->next != NULL; p = p->next)
        if (p->data > p->next->data)
            return false;
    return true;
}`,
  hints: ['Compare each node with its successor: the walker looks one ahead (p and p->next).', 'Because you read p->next->data, the loop must stop when p->next is NULL, and the empty list needs its own check before the loop.', 'if (head == NULL) return true;\nfor (IntNode* p = head; ____ != NULL; p = p->next)\n    if (p->data > ____)\n        return false;\nreturn true;'],
  tests: [ilTest('empty', [], 'isSorted()', { ret: 1 }), ilTest('single', [3], 'isSorted()', { ret: 1 }), ilTest('sorted with duplicates', [1, 2, 2, 5], 'isSorted()', { ret: 1 }), ilTest('unsorted in the middle', [1, 3, 2], 'isSorted()', { ret: 1 }), ilTest('unsorted at the end', [1, 2, 5, 4], 'isSorted()', { ret: 1 })] });
IL({ id: 'list-equals', fam: 'list-walk', title: 'operator==(other)', target: 'operator==',
  desc: 'Two lists are equal if they have the same length and the same value at every index.',
  stub: 'bool IntList::operator==(const IntList& other) const\n{\n    /* TODO */\n}\n',
  sol: C`bool IntList::operator==(const IntList& other) const
{
    IntNode* a = head;
    IntNode* b = other.head;
    while (a != NULL && b != NULL) {
        if (a->data != b->data)
            return false;
        a = a->next;
        b = b->next;
    }
    return a == NULL && b == NULL;   // both must end together
}`,
  hints: ['Two walkers moving in lock-step, one per list.', 'Stop when either walker reaches NULL. After the loop, the lists are equal only if BOTH walkers are NULL (otherwise the lengths differ).', 'IntNode* a = head;\nIntNode* b = other.head;\nwhile (a != NULL && b != NULL) {\n    if (____) return false;\n    a = a->next; b = b->next;\n}\nreturn ____;'],
  tests: [ilTest('both empty', [], 'operator==(other)', { ret: 1, other: [] }), ilTest('equal', [1, 2, 3], 'operator==(other)', { ret: 1, other: [1, 2, 3] }), ilTest('other shorter', [1, 2, 3], 'operator==(other)', { ret: 1, other: [1, 2] }), ilTest('other longer', [1, 2], 'operator==(other)', { ret: 1, other: [1, 2, 3] }), ilTest('differ in middle', [1, 2, 3], 'operator==(other)', { ret: 1, other: [1, 9, 3] })] });

// ---------- Family: stop one before ----------
FAM('list-before', 'Stop one node before', 'algo', 'To change node i you need a pointer to node i-1. The head is the special case.');
IL({ id: 'list-dropLast', fam: 'list-before', title: 'dropLast(k)', target: 'dropLast', withSize: true,
  desc: 'Remove the <b>last k</b> elements (assume <code>k &lt;= size()</code>). Every removed node must be deleted.',
  stub: 'void IntList::dropLast(int k)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::dropLast(int k)
{
    int n = size();
    if (k == 0) return;
    if (k == n) {                      // everything goes, head changes
        while (head != NULL) {
            IntNode* tmp = head;
            head = head->next;
            delete tmp;
        }
        return;
    }
    IntNode* last = head;            // the last node that stays
    for (int i = 0; i < n - k - 1; i++)
        last = last->next;
    IntNode* curr = last->next;
    last->next = NULL;
    while (curr != NULL) {
        IntNode* tmp = curr;
        curr = curr->next;
        delete tmp;
    }
}`,
  hints: ['"Stop one before" + "delete a chain". Find the last node that survives, cut the list after it, then delete the cut-off chain.', 'The survivor is at index n-k-1, so walk n-k-1 steps from head. k == n is special: there is no survivor and head must become NULL. While deleting a chain, save next BEFORE delete.', 'IntNode* last = head;\nfor (int i = 0; i < n - k - 1; i++) last = last->next;\nIntNode* curr = last->next;\nlast->next = ____;\nwhile (curr != NULL) {\n    IntNode* tmp = curr;\n    curr = ____;\n    delete ____;\n}'],
  tests: [ilTest('remove 2 of 5', [1, 2, 3, 4, 5], 'dropLast(2)'), ilTest('remove all', [1, 2, 3], 'dropLast(3)'), ilTest('remove none', [1, 2, 3], 'dropLast(0)'), ilTest('single element', [7], 'dropLast(1)'), ilTest('remove last only', [1, 2], 'dropLast(1)')] });
IL({ id: 'list-removeRange', fam: 'list-before', title: 'removeRange(start, count)', target: 'removeRange',
  desc: 'Remove <code>count</code> nodes starting at index <code>start</code> (assume the range is valid). Delete them.<br><code>a→b→c→d→e</code>, (1,3) ⇒ <code>a→e</code>',
  stub: 'void IntList::removeRange(int start, int count)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::removeRange(int start, int count)
{
    if (count == 0) return;
    if (start == 0) {
        for (int i = 0; i < count; i++) {
            IntNode* tmp = head;
            head = head->next;
            delete tmp;
        }
        return;
    }
    IntNode* prev = head;
    for (int i = 0; i < start - 1; i++)
        prev = prev->next;
    for (int i = 0; i < count; i++) {
        IntNode* tmp = prev->next;
        prev->next = tmp->next;
        delete tmp;
    }
}`,
  hints: ['Stop one before index start, then repeatedly unlink prev->next.', 'If start == 0 there is no "before" node: remove from the head count times. Otherwise walk start-1 steps; prev stays still while you remove count successors.', 'IntNode* prev = head;\nfor (int i = 0; i < start - 1; i++) prev = prev->next;\nfor (int i = 0; i < count; i++) {\n    IntNode* tmp = ____;\n    prev->next = ____;\n    delete tmp;\n}'],
  tests: [ilTest('middle range', [1, 2, 3, 4, 5], 'removeRange(1, 3)'), ilTest('from head', [1, 2, 3], 'removeRange(0, 2)'), ilTest('everything', [1, 2, 3], 'removeRange(0, 3)'), ilTest('last element', [1, 2, 3], 'removeRange(2, 1)'), ilTest('count 0', [1, 2, 3], 'removeRange(1, 0)')] });
IL({ id: 'list-addSorted', fam: 'list-before', title: 'addSorted(value)', target: 'addSorted',
  desc: 'The list is sorted. Insert <code>value</code> so it stays sorted; if equal values exist, insert <b>after</b> them.',
  stub: 'void IntList::addSorted(int value)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::addSorted(int value)
{
    if (head == NULL || value < head->data) {
        head = new IntNode(value, head);
        return;
    }
    IntNode* curr = head;
    while (curr->next != NULL && curr->next->data <= value)
        curr = curr->next;
    curr->next = new IntNode(value, curr->next);
}`,
  hints: ['Stop one before the insertion point, then link the new node in: new IntNode(value, curr->next).', 'Front case: empty list or value < head->data → new node becomes the head. Otherwise advance while the NEXT node is <= value (that puts equal values before the new one). Order of && matters: check curr->next != NULL first.', 'if (head == NULL || value < head->data) { head = new IntNode(value, head); return; }\nIntNode* curr = head;\nwhile (curr->next != NULL && ____)\n    curr = curr->next;\ncurr->next = new IntNode(value, ____);'],
  tests: [ilTest('middle', [1, 3, 5], 'addSorted(4)'), ilTest('into empty', [], 'addSorted(4)'), ilTest('new head', [2, 3], 'addSorted(1)'), ilTest('new back', [2, 3], 'addSorted(9)'), ilTest('equal values', [1, 2, 2, 3], 'addSorted(2)')] });
IL({ id: 'list-insertAfterEach', fam: 'list-before', title: 'insertAfterEach(target, value)', target: 'insertAfterEach',
  desc: 'After every node whose data is <code>target</code>, insert a new node with <code>value</code>. Careful: <code>value</code> may equal <code>target</code>.',
  stub: 'void IntList::insertAfterEach(int target, int value)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::insertAfterEach(int target, int value)
{
    IntNode* curr = head;
    while (curr != NULL) {
        if (curr->data == target) {
            curr->next = new IntNode(value, curr->next);
            curr = curr->next;            // skip over the node just inserted
        }
        curr = curr->next;
    }
}`,
  hints: ['Insert-after is easy (you already stand on the node). The trap is visiting the inserted node again.', 'After inserting, move the walker past the new node before the normal step; otherwise when value == target you insert forever.', 'if (curr->data == target) {\n    curr->next = new IntNode(value, curr->next);\n    curr = ____;   // skip the new node\n}\ncurr = curr->next;'],
  tests: [ilTest('two targets', [1, 2, 1, 3], 'insertAfterEach(1, 9)'), ilTest('empty', [], 'insertAfterEach(1, 9)'), ilTest('value == target', [2, 2], 'insertAfterEach(2, 2)'), ilTest('no target', [5, 6], 'insertAfterEach(7, 0)')] });
IL({ id: 'list-doubleEach', fam: 'list-before', title: 'doubleEach()', target: 'doubleEach',
  desc: 'Duplicate every element in place: <code>1→2→3</code> ⇒ <code>1→1→2→2→3→3</code>.',
  stub: 'void IntList::doubleEach()\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::doubleEach()
{
    IntNode* curr = head;
    while (curr != NULL) {
        curr->next = new IntNode(curr->data, curr->next);
        curr = curr->next->next;      // jump over the copy
    }
}`,
  hints: ['Insert-after on every node, then jump two steps.', 'curr->next = new IntNode(curr->data, curr->next); then the next original node is curr->next->next.', 'while (curr != NULL) {\n    curr->next = new IntNode(____, ____);\n    curr = ____;\n}'],
  tests: [ilTest('three', [1, 2, 3], 'doubleEach()'), ilTest('empty', [], 'doubleEach()'), ilTest('one', [5], 'doubleEach()')] });

// ---------- Family: removal ----------
FAM('list-remove', 'Removing nodes', 'algo', 'Unlink then delete. The head is special; prev must NOT advance after a removal.');
IL({ id: 'list-removeAll', fam: 'list-remove', title: 'removeAll(val)', target: 'removeAll',
  desc: 'Remove (and delete) <b>every</b> node whose value is <code>val</code>. No effect if <code>val</code> is not present.',
  stub: 'void IntList::removeAll(int val)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::removeAll(int val)
{
    while (head != NULL && head->data == val) {   // matches at the head
        IntNode* tmp = head;
        head = head->next;
        delete tmp;
    }
    if (head == NULL) return;
    IntNode* prev = head;                           // prev is always a kept node
    while (prev->next != NULL) {
        if (prev->next->data == val) {
            IntNode* tmp = prev->next;
            prev->next = tmp->next;
            delete tmp;                               // prev does NOT move
        } else {
            prev = prev->next;
        }
    }
}`,
  hints: ['Two phases: (1) remove matches at the head with a while loop, (2) walk with prev = a node you keep, looking at prev->next.', 'In phase 2, when prev->next matches: save it, bypass it (prev->next = tmp->next), delete it, and do NOT advance prev, because the new prev->next may also match.', 'while (head != NULL && head->data == val) { IntNode* tmp = head; head = ____; delete tmp; }\nif (head == NULL) return;\nIntNode* prev = head;\nwhile (prev->next != NULL) {\n    if (prev->next->data == val) { IntNode* tmp = prev->next; prev->next = ____; delete tmp; }\n    else prev = prev->next;\n}'],
  tests: [ilTest('scattered', [1, 2, 1, 3, 1], 'removeAll(1)'), ilTest('all match', [1, 1, 1], 'removeAll(1)'), ilTest('empty', [], 'removeAll(1)'), ilTest('no match', [2, 3], 'removeAll(1)'), ilTest('adjacent matches', [2, 1, 1, 2], 'removeAll(1)'), ilTest('last element', [1, 2], 'removeAll(2)')] });
IL({ id: 'list-removeDuplicates', fam: 'list-remove', title: 'removeDuplicates() — sorted', target: 'removeDuplicates',
  desc: 'The list is sorted. Keep only the first of each run of equal values; delete the rest.<br><code>1→1→2→3→3→3</code> ⇒ <code>1→2→3</code>',
  stub: 'void IntList::removeDuplicates()\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::removeDuplicates()
{
    if (head == NULL) return;
    IntNode* curr = head;
    while (curr->next != NULL) {
        if (curr->next->data == curr->data) {
            IntNode* tmp = curr->next;
            curr->next = tmp->next;
            delete tmp;
        } else {
            curr = curr->next;
        }
    }
}`,
  hints: ['Sorted ⇒ duplicates are adjacent. Compare curr with curr->next.', 'The head is never removed (it is the first of its run), so no head special case — only the empty list. Do not advance after a removal.', 'while (curr->next != NULL) {\n    if (curr->next->data == curr->data) { IntNode* tmp = curr->next; curr->next = ____; delete tmp; }\n    else ____;\n}'],
  tests: [ilTest('runs', [1, 1, 2, 3, 3, 3], 'removeDuplicates()'), ilTest('empty', [], 'removeDuplicates()'), ilTest('all equal', [4, 4, 4, 4], 'removeDuplicates()'), ilTest('no duplicates', [1, 2, 3], 'removeDuplicates()')] });
IL({ id: 'list-removeOddIndices', fam: 'list-remove', title: 'removeOddIndices()', target: 'removeOddIndices',
  desc: 'Remove the nodes at odd indices 1, 3, 5, … (0-based).<br><code>a→b→c→d→e</code> ⇒ <code>a→c→e</code>',
  stub: 'void IntList::removeOddIndices()\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::removeOddIndices()
{
    IntNode* curr = head;
    while (curr != NULL && curr->next != NULL) {
        IntNode* tmp = curr->next;
        curr->next = tmp->next;
        delete tmp;
        curr = curr->next;
    }
}`,
  hints: ['Stand on a kept node, remove its successor, then step to the next kept node.', 'Loop while both curr and curr->next exist; after deleting, curr = curr->next lands on the next even-index node (or NULL).', 'while (curr != NULL && curr->next != NULL) {\n    IntNode* tmp = curr->next;\n    curr->next = ____;\n    delete tmp;\n    curr = ____;\n}'],
  tests: [ilTest('five', [1, 2, 3, 4, 5], 'removeOddIndices()'), ilTest('empty', [], 'removeOddIndices()'), ilTest('one', [1], 'removeOddIndices()'), ilTest('four', [1, 2, 3, 4], 'removeOddIndices()')] });

// ---------- Family: reversing ----------
FAM('list-reverse', 'Reversing links', 'algo', 'prev / curr / next: save next, flip the arrow, advance both.');
IL({ id: 'list-reverse', fam: 'list-reverse', title: 'reverse()', target: 'reverse', checks: { noNew: true, relink: true },
  desc: 'Reverse the list. Do not create nodes and do not change data: only flip the <code>next</code> arrows.<br><code>1→3→5→7</code> ⇒ <code>7→5→3→1</code>',
  stub: 'void IntList::reverse()\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::reverse()
{
    IntNode* prev = NULL;
    IntNode* curr = head;
    while (curr != NULL) {
        IntNode* nxt = curr->next;   // save before overwriting
        curr->next = prev;            // flip the arrow
        prev = curr;
        curr = nxt;
    }
    head = prev;
}`,
  hints: ['Three pointers: prev (head of the already-reversed part, starts NULL), curr (next node to process), nxt (saved successor).', 'In each iteration: save curr->next FIRST, then point curr back to prev, then advance prev and curr. When curr becomes NULL, prev is the new head.', 'IntNode* prev = NULL;\nIntNode* curr = head;\nwhile (curr != NULL) {\n    IntNode* nxt = ____;\n    curr->next = ____;\n    prev = ____;\n    curr = ____;\n}\nhead = ____;'],
  tests: [ilTest('four', [1, 3, 5, 7], 'reverse()'), ilTest('empty', [], 'reverse()'), ilTest('one', [1], 'reverse()'), ilTest('two', [1, 2], 'reverse()'), ilTest('five', [4, 4, 2, 9, 1], 'reverse()')] });
IL({ id: 'list-reverseBetween', fam: 'list-reverse', title: 'reverseBetween(m, n)', target: 'reverseBetween', checks: { noNew: true, relink: true },
  desc: 'Reverse only the part from index <code>m</code> to index <code>n</code> (inclusive, 0-based, <code>0 &lt;= m &lt;= n &lt; size()</code>). Relink, no new nodes.<br><code>1→2→3→4→5</code>, (1,3) ⇒ <code>1→4→3→2→5</code>',
  stub: 'void IntList::reverseBetween(int m, int n)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::reverseBetween(int m, int n)
{
    if (m == n) return;
    IntNode* before = NULL;               // node at m-1 (NULL if m == 0)
    IntNode* curr = head;
    for (int i = 0; i < m; i++) { before = curr; curr = curr->next; }
    IntNode* segFirst = curr;             // becomes the segment's last node
    IntNode* prev = NULL;
    for (int i = m; i <= n; i++) {         // classic reverse, n-m+1 times
        IntNode* nxt = curr->next;
        curr->next = prev;
        prev = curr;
        curr = nxt;
    }
    segFirst->next = curr;                 // reconnect the tail
    if (before == NULL) head = prev;      // reconnect the head
    else before->next = prev;
}`,
  hints: ['Same prev/curr/next loop as reverse(), but only n-m+1 times, plus two reconnections at the ends.', 'Remember the node before the segment (NULL if m == 0) and the segment\'s first node. After the loop, prev is the new segment head and curr is the first node after the segment.', 'segFirst->next = ____;           // what comes after the segment\nif (before == NULL) head = ____;\nelse before->next = ____;'],
  tests: [ilTest('middle', [1, 2, 3, 4, 5], 'reverseBetween(1, 3)'), ilTest('from head', [1, 2, 3, 4], 'reverseBetween(0, 2)'), ilTest('to the end', [1, 2, 3, 4], 'reverseBetween(2, 3)'), ilTest('whole list', [1, 2, 3], 'reverseBetween(0, 2)'), ilTest('m == n', [1, 2, 3], 'reverseBetween(1, 1)')] });
IL({ id: 'list-reverseInGroups', fam: 'list-reverse', title: 'reverseInGroups(k)', target: 'reverseInGroups', checks: { noNew: true, relink: true },
  desc: 'Reverse every consecutive group of <code>k</code> nodes (<code>k &gt;= 1</code>). A last group shorter than k is also reversed.<br><code>1→2→3→4→5→6→7</code>, k=3 ⇒ <code>3→2→1→6→5→4→7</code>',
  stub: 'void IntList::reverseInGroups(int k)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::reverseInGroups(int k)
{
    IntNode* prevTail = NULL;       // last node of the previous (already reversed) group
    IntNode* curr = head;
    while (curr != NULL) {
        IntNode* groupFirst = curr;
        IntNode* prev = NULL;
        for (int i = 0; i < k && curr != NULL; i++) {
            IntNode* nxt = curr->next;
            curr->next = prev;
            prev = curr;
            curr = nxt;
        }
        if (prevTail == NULL) head = prev;     // first group: new head
        else prevTail->next = prev;
        prevTail = groupFirst;                  // old first is now this group's last
    }
    if (prevTail != NULL) prevTail->next = NULL;
}`,
  hints: ['Repeat reverseBetween-style reversal group by group; the glue is a pointer to the tail of the previous group.', 'For each group: remember its first node (it will be the group\'s last), reverse up to k nodes, then attach the reversed group to the previous tail (or to head for the first group). The final tail must end with NULL.', 'if (prevTail == NULL) head = prev;\nelse prevTail->next = prev;\nprevTail = ____;   // which node is now last in this group?'],
  tests: [ilTest('k = 3, leftover', [1, 2, 3, 4, 5, 6, 7], 'reverseInGroups(3)'), ilTest('k = 2', [1, 2, 3, 4], 'reverseInGroups(2)'), ilTest('k = 1', [1, 2, 3], 'reverseInGroups(1)'), ilTest('k > size', [1, 2, 3], 'reverseInGroups(5)'), ilTest('empty', [], 'reverseInGroups(2)')] });

// ---------- Family: relinking ----------
FAM('list-relink', 'Relinking nodes', 'algo', 'Move nodes by changing next pointers. Draw the arrows before writing the assignments.');
IL({ id: 'list-swapPairs', fam: 'list-relink', title: 'swapPairs()', target: 'swapPairs', checks: { relink: true },
  desc: 'Swap adjacent elements two by two. With an odd count the last one stays.<br><code>1→2→3→4→5→6→7</code> ⇒ <code>2→1→4→3→6→5→7</code><br>Swap the <b>nodes</b> (links), not the data.',
  stub: 'void IntList::swapPairs()\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::swapPairs()
{
    if (head == NULL || head->next == NULL) return;
    IntNode* first = head;
    IntNode* second = head->next;
    first->next = second->next;
    second->next = first;
    head = second;
    IntNode* prev = first;            // tail of the last swapped pair
    while (prev->next != NULL && prev->next->next != NULL) {
        first = prev->next;
        second = first->next;
        first->next = second->next;
        second->next = first;
        prev->next = second;
        prev = first;
    }
}`,
  hints: ['A pair swap touches three links: (node before the pair)->next, first->next, second->next. The first pair has no node before it, so head plays that role.', 'Order: first->next = second->next; second->next = first; before->next = second. Then the new "before" is first (now the pair\'s tail).', 'first = prev->next; second = first->next;\nfirst->next = ____;\nsecond->next = ____;\nprev->next = ____;\nprev = ____;'],
  tests: [ilTest('seven', [1, 2, 3, 4, 5, 6, 7], 'swapPairs()'), ilTest('four', [1, 2, 3, 4], 'swapPairs()'), ilTest('empty', [], 'swapPairs()'), ilTest('one', [1], 'swapPairs()'), ilTest('two', [1, 2], 'swapPairs()'), ilTest('three', [1, 2, 3], 'swapPairs()')] });
IL({ id: 'list-rotateLeft', fam: 'list-relink', title: 'rotateLeft(k)', target: 'rotateLeft', withSize: true, checks: { noNew: true, relink: true },
  desc: 'Move the first k nodes (in order) to the end. <code>0 &lt;= k &lt;= size()</code>. No new nodes, no data changes.<br><code>1→2→3→4→5</code>, k=2 ⇒ <code>3→4→5→1→2</code>',
  stub: 'void IntList::rotateLeft(int k)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::rotateLeft(int k)
{
    int n = size();
    if (k == 0 || k == n) return;
    IntNode* cut = head;              // last node of the moved block
    for (int i = 0; i < k - 1; i++)
        cut = cut->next;
    IntNode* last = cut;               // last node of the whole list
    while (last->next != NULL)
        last = last->next;
    IntNode* oldFront = head;
    head = cut->next;
    last->next = oldFront;
    cut->next = NULL;
}`,
  hints: ['Cut and reconnect: find the k-th node (end of the moved block) and the last node.', 'Three links change: the new head is cut->next, the old last node points to the old head, and cut->next becomes NULL. Handle k == 0 and k == size() first.', 'IntNode* oldFront = head;\nhead = ____;\nlast->next = ____;\ncut->next = ____;'],
  tests: [ilTest('k = 2', [1, 2, 3, 4, 5], 'rotateLeft(2)'), ilTest('k = 0', [1, 2, 3], 'rotateLeft(0)'), ilTest('k = size', [1, 2, 3], 'rotateLeft(3)'), ilTest('k = 1', [1, 2, 3], 'rotateLeft(1)'), ilTest('two nodes', [1, 2], 'rotateLeft(1)')] });
IL({ id: 'list-moveMinToFront', fam: 'list-relink', title: 'moveMinToFront()', target: 'moveMinToFront', checks: { noNew: true, relink: true },
  desc: 'Move the node with the smallest value (its first occurrence) to the head by relinking.<br><code>4→2→5→1→3</code> ⇒ <code>1→4→2→5→3</code>',
  stub: 'void IntList::moveMinToFront()\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::moveMinToFront()
{
    if (head == NULL || head->next == NULL) return;
    IntNode* beforeMin = NULL;              // NULL means the min is the head
    IntNode* minNode = head;
    for (IntNode* prev = head; prev->next != NULL; prev = prev->next) {
        if (prev->next->data < minNode->data) {
            minNode = prev->next;
            beforeMin = prev;
        }
    }
    if (beforeMin == NULL) return;
    beforeMin->next = minNode->next;
    minNode->next = head;
    head = minNode;
}`,
  hints: ['To unlink a node you need the node before it, so track "beforeMin" while searching, not just the min.', 'Search with a walker that looks at prev->next. If the min is already the head, do nothing. Otherwise: unlink (beforeMin->next = minNode->next), then push to the head.', 'beforeMin->next = ____;\nminNode->next = ____;\nhead = ____;'],
  tests: [ilTest('middle', [4, 2, 5, 1, 3], 'moveMinToFront()'), ilTest('already head', [1, 2, 3], 'moveMinToFront()'), ilTest('empty', [], 'moveMinToFront()'), ilTest('last', [3, 2], 'moveMinToFront()'), ilTest('tie', [2, 1, 1], 'moveMinToFront()')] });
IL({ id: 'list-absorb', fam: 'list-relink', title: 'absorb(other)', target: 'absorb', checks: { noNew: true },
  desc: 'Chain the whole <code>other</code> list to the end of <code>this</code>; <code>other</code> becomes empty. Move the nodes, do not copy.<br><code>this: 1→2</code>, <code>other: 3→5</code> ⇒ <code>this: 1→2→3→5</code>, <code>other: empty</code>',
  stub: 'void IntList::absorb(IntList& other)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::absorb(IntList& other)
{
    if (head == NULL) {
        head = other.head;
        other.head = NULL;
        return;
    }
    IntNode* last = head;
    while (last->next != NULL)
        last = last->next;
    last->next = other.head;
    other.head = NULL;
}`,
  hints: ['Walk to the last node of this list and hang other\'s chain on it. You may access other.head (same class).', 'Two special cases: this is empty (head takes other\'s chain directly). In every case other.head must become NULL — otherwise both lists own the same nodes and they get deleted twice.', 'if (head == NULL) { head = ____; other.head = ____; return; }\nIntNode* last = head;\nwhile (last->next != NULL) last = last->next;\nlast->next = ____;\nother.head = ____;'],
  tests: [ilTest('both non-empty', [1, 2], 'absorb(other)', { other: [3, 5, 2, 1] }), ilTest('this empty', [], 'absorb(other)', { other: [4, 5] }), ilTest('other empty', [1, 2], 'absorb(other)', { other: [] }), ilTest('both empty', [], 'absorb(other)', { other: [] })] });

// ---------- Family: two lists ----------
FAM('list-two', 'Two lists at once', 'algo', 'Zip, split, partition. Keep a tail pointer for each list you build.');
IL({ id: 'list-interleave', fam: 'list-two', title: 'interleave(other)', target: 'interleave', checks: { noNew: true, relink: true },
  desc: 'Zip the nodes: <code>a0 b0 a1 b1 …</code>; leftovers of the longer list go to the end. <code>other</code> becomes empty. No new nodes.<br><code>1→2→3</code> + <code>7→8</code> ⇒ <code>1→7→2→8→3</code>',
  stub: 'void IntList::interleave(IntList& other)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::interleave(IntList& other)
{
    if (head == NULL) {
        head = other.head;
        other.head = NULL;
        return;
    }
    IntNode* a = head;
    IntNode* b = other.head;
    while (a != NULL && b != NULL) {
        IntNode* aNext = a->next;
        IntNode* bNext = b->next;
        a->next = b;
        if (aNext == NULL) break;        // rest of b is already attached to b
        b->next = aNext;
        a = aNext;
        b = bNext;
    }
    other.head = NULL;
}`,
  hints: ['Two walkers; in each round save BOTH successors before relinking.', 'Round: a->next = b; b->next = aNext; then advance a = aNext, b = bNext. If aNext is NULL, b\'s remaining chain is already attached — stop. If b runs out first, a\'s rest is still linked.', 'IntNode* aNext = a->next;\nIntNode* bNext = b->next;\na->next = ____;\nif (aNext == NULL) break;\nb->next = ____;\na = aNext; b = bNext;'],
  tests: [ilTest('this longer', [1, 2, 3], 'interleave(other)', { other: [7, 8] }), ilTest('other longer', [1], 'interleave(other)', { other: [7, 8, 9] }), ilTest('this empty', [], 'interleave(other)', { other: [4, 5] }), ilTest('other empty', [1, 2], 'interleave(other)', { other: [] }), ilTest('equal length', [1, 2], 'interleave(other)', { other: [3, 4] })] });
IL({ id: 'list-moveOddIndices', fam: 'list-two', title: 'moveOddIndices(other)', target: 'moveOddIndices', checks: { noNew: true, relink: true },
  desc: 'Move the nodes at odd indices (1, 3, 5, …) to <code>other</code>, keeping their order (other starts empty). No new nodes.<br><code>0→1→2→3→4</code> ⇒ this <code>0→2→4</code>, other <code>1→3</code>',
  stub: 'void IntList::moveOddIndices(IntList& other)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::moveOddIndices(IntList& other)
{
    IntNode* even = head;
    IntNode* rhsLast = NULL;
    while (even != NULL && even->next != NULL) {
        IntNode* odd = even->next;
        even->next = odd->next;          // unlink odd from this list
        odd->next = NULL;
        if (rhsLast == NULL) other.head = odd;
        else rhsLast->next = odd;
        rhsLast = odd;
        even = even->next;
    }
}`,
  hints: ['Unlink every second node and append it to other using a tail pointer for other.', 'Stand on an even node: odd = even->next; bypass it; terminate it (odd->next = NULL); append to other (head if other is empty, else rhsLast->next); advance even.', 'IntNode* odd = even->next;\neven->next = ____;\nodd->next = NULL;\nif (rhsLast == NULL) other.head = odd; else ____;\nrhsLast = odd;\neven = ____;'],
  tests: [ilTest('five', [10, 11, 12, 13, 14], 'moveOddIndices(other)', { other: [] }), ilTest('empty', [], 'moveOddIndices(other)', { other: [] }), ilTest('one', [5], 'moveOddIndices(other)', { other: [] }), ilTest('two', [5, 6], 'moveOddIndices(other)', { other: [] }), ilTest('four', [1, 2, 3, 4], 'moveOddIndices(other)', { other: [] })] });
IL({ id: 'list-partition', fam: 'list-two', title: 'partition(x)', target: 'partition', checks: { noNew: true, relink: true },
  desc: 'Rearrange so that all nodes with data &lt; x come before the nodes with data &gt;= x. Keep the original relative order inside each group (stable). Relink only.<br><code>3→8→1→5→2</code>, x=4 ⇒ <code>3→1→2→8→5</code>',
  stub: 'void IntList::partition(int x)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::partition(int x)
{
    IntNode* lessHead = NULL; IntNode* lessTail = NULL;
    IntNode* moreHead = NULL; IntNode* moreTail = NULL;
    IntNode* curr = head;
    while (curr != NULL) {
        IntNode* nxt = curr->next;
        curr->next = NULL;
        if (curr->data < x) {
            if (lessTail == NULL) lessHead = curr; else lessTail->next = curr;
            lessTail = curr;
        } else {
            if (moreTail == NULL) moreHead = curr; else moreTail->next = curr;
            moreTail = curr;
        }
        curr = nxt;
    }
    if (lessTail == NULL) head = moreHead;
    else { lessTail->next = moreHead; head = lessHead; }
}`,
  hints: ['Build two sub-lists (head + tail each) while walking once, then concatenate them.', 'Detach each node (save next, set curr->next = NULL) and append it to the "less" or "more" list. At the end: if "less" is empty, head = moreHead; otherwise lessTail->next = moreHead and head = lessHead.', 'if (curr->data < x) {\n    if (lessTail == NULL) lessHead = curr; else ____ = curr;\n    lessTail = curr;\n} else { ... }'],
  tests: [ilTest('mixed', [3, 8, 1, 5, 2], 'partition(4)'), ilTest('all less', [1, 2, 3], 'partition(9)'), ilTest('all greater', [5, 6, 7], 'partition(1)'), ilTest('empty', [], 'partition(1)'), ilTest('equal goes right', [4, 1, 4, 2], 'partition(4)')] });
IL({ id: 'list-splitHalf', fam: 'list-two', title: 'splitHalf(other)', target: 'splitHalf', checks: { noNew: true },
  desc: 'Move the second half of the list into <code>other</code> (other starts empty). With an odd count, the extra node stays in <code>this</code>. Find the middle with slow/fast pointers (no size()).<br><code>1→2→3→4→5</code> ⇒ this <code>1→2→3</code>, other <code>4→5</code>',
  stub: 'void IntList::splitHalf(IntList& other)\n{\n    /* TODO */\n}\n',
  sol: C`void IntList::splitHalf(IntList& other)
{
    if (head == NULL) return;
    IntNode* slow = head;
    IntNode* fast = head->next;
    while (fast != NULL && fast->next != NULL) {
        slow = slow->next;
        fast = fast->next->next;
    }
    other.head = slow->next;     // slow = last node of the first half
    slow->next = NULL;
}`,
  hints: ['Slow/fast: fast moves 2, slow moves 1; when fast hits the end, slow is near the middle.', 'Start fast one ahead (fast = head->next) so slow stops on the LAST node of the first half. Then cut after slow.', 'IntNode* slow = head;\nIntNode* fast = head->next;\nwhile (fast != NULL && fast->next != NULL) { slow = ____; fast = ____; }\nother.head = ____;\nslow->next = NULL;'],
  tests: [ilTest('odd', [1, 2, 3, 4, 5], 'splitHalf(other)', { other: [] }), ilTest('even', [1, 2, 3, 4], 'splitHalf(other)', { other: [] }), ilTest('one', [1], 'splitHalf(other)', { other: [] }), ilTest('two', [1, 2], 'splitHalf(other)', { other: [] }), ilTest('empty', [], 'splitHalf(other)', { other: [] })] });

// ---------- Family: runner ----------
FAM('list-runner', 'Runner / slow-fast pointers', 'algo', 'Two walkers with a gap or different speeds: k-th from end, middle, cycles, palindromes.');
IL({ id: 'list-kthFromEnd', fam: 'list-runner', title: 'kthFromEnd(k)', target: 'kthFromEnd',
  desc: 'Return the k-th element from the end (<code>k = 1</code> is the last one, <code>1 &lt;= k &lt;= size()</code>). Do it in one pass without calling size(): start a "lead" pointer k nodes ahead.',
  stub: 'int IntList::kthFromEnd(int k) const\n{\n    /* TODO */\n}\n',
  sol: C`int IntList::kthFromEnd(int k) const
{
    IntNode* lead = head;
    for (int i = 0; i < k; i++)
        lead = lead->next;
    IntNode* trail = head;
    while (lead != NULL) {
        lead = lead->next;
        trail = trail->next;
    }
    return trail->data;
}`,
  hints: ['Two walkers with a fixed gap of k nodes.', 'Move lead k steps first. Then move both together until lead is NULL; trail is now k nodes from the end.', 'IntNode* lead = head;\nfor (int i = 0; i < k; i++) lead = lead->next;\nIntNode* trail = head;\nwhile (lead != NULL) { lead = ____; trail = ____; }\nreturn trail->data;'],
  tests: [ilTest('last', [1, 2, 3, 4, 5], 'kthFromEnd(1)', { ret: 1 }), ilTest('first', [1, 2, 3, 4, 5], 'kthFromEnd(5)', { ret: 1 }), ilTest('second last', [1, 2, 3, 4, 5], 'kthFromEnd(2)', { ret: 1 }), ilTest('single', [9], 'kthFromEnd(1)', { ret: 1 })] });
IL({ id: 'list-middle', fam: 'list-runner', title: 'middle()', target: 'middle',
  desc: 'Return the middle value of a non-empty list; for even length return the <b>second</b> middle (index n/2). Use slow/fast pointers.',
  stub: 'int IntList::middle() const\n{\n    /* TODO */\n}\n',
  sol: C`int IntList::middle() const
{
    IntNode* slow = head;
    IntNode* fast = head;
    while (fast != NULL && fast->next != NULL) {
        slow = slow->next;
        fast = fast->next->next;
    }
    return slow->data;
}`,
  hints: ['slow moves 1, fast moves 2.', 'Both start at head. Loop while fast != NULL && fast->next != NULL (check in this order). When it stops, slow is at index n/2.', 'while (fast != NULL && fast->next != NULL) {\n    slow = ____;\n    fast = ____;\n}\nreturn slow->data;'],
  tests: [ilTest('odd', [1, 2, 3, 4, 5], 'middle()', { ret: 1 }), ilTest('even', [1, 2, 3, 4], 'middle()', { ret: 1 }), ilTest('one', [7], 'middle()', { ret: 1 }), ilTest('two', [7, 8], 'middle()', { ret: 1 })] });
IL({ id: 'list-isPalindrome', fam: 'list-runner', title: 'isPalindrome()', target: 'isPalindrome',
  desc: 'Return <code>true</code> if the list reads the same both ways. No extra data structures and no new nodes: find the middle, reverse the second half, compare, then <b>reverse it back</b> so the list is unchanged.',
  checks: { noNew: true },
  stub: 'bool IntList::isPalindrome()\n{\n    /* TODO */\n}\n',
  sol: C`bool IntList::isPalindrome()
{
    if (head == NULL || head->next == NULL) return true;
    IntNode* slow = head;
    IntNode* fast = head->next;
    while (fast != NULL && fast->next != NULL) {
        slow = slow->next;
        fast = fast->next->next;
    }
    // reverse the second half (after slow)
    IntNode* prev = NULL;
    IntNode* curr = slow->next;
    while (curr != NULL) { IntNode* nxt = curr->next; curr->next = prev; prev = curr; curr = nxt; }
    bool result = true;
    IntNode* a = head;
    IntNode* b = prev;
    while (b != NULL) {
        if (a->data != b->data) { result = false; break; }
        a = a->next;
        b = b->next;
    }
    // restore
    curr = prev; prev = NULL;
    while (curr != NULL) { IntNode* nxt = curr->next; curr->next = prev; prev = curr; curr = nxt; }
    slow->next = prev;
    return result;
}`,
  hints: ['Combine two known patterns: slow/fast to find the end of the first half, then reverse() on the second half.', 'Compare the first half with the reversed second half (stop when the second runs out). Do not return early before restoring: reverse the second half again and reattach it to slow->next.', 'curr = prev; prev = NULL;\nwhile (curr != NULL) { ... reverse ... }\nslow->next = ____;\nreturn result;'],
  tests: [ilTest('odd palindrome', [1, 2, 3, 2, 1], 'isPalindrome()', { ret: 1 }), ilTest('even palindrome', [1, 2, 2, 1], 'isPalindrome()', { ret: 1 }), ilTest('not palindrome', [1, 2, 3], 'isPalindrome()', { ret: 1 }), ilTest('empty', [], 'isPalindrome()', { ret: 1 }), ilTest('two different', [1, 2], 'isPalindrome()', { ret: 1 })] });

// ============================================================
//  Node<T> free functions
// ============================================================
const ND = (o) => Q(Object.assign({ type: 'algo', style: 'exam', files: nodeFiles(o.stub, o.sol), support: 'node' }, o));
function nt(name, lists, stmt, o = {}) {
  let c = '';
  for (const k in lists) c += mkList(k, lists[k]);
  if (o.cycle) c += o.cycle;
  c += '    cout << boolalpha;\n' + stmt.split('\n').map(l => '    ' + l).join('\n') + '\n';
  for (const p of (o.print || [])) c += `    cout << "${p}: "; printList(${p});\n`;
  for (const p of (o.free || o.print || [])) c += `    freeList(${p});\n`;
  return { name, code: c };
}
FAM('node-basics', 'Node<T> functions', 'algo', 'Free functions on a raw head pointer (a bare struct with no constructor).');
ND({ id: 'node-length', fam: 'node-basics', title: 'length(p)', target: 'length', checks: { noRecursion: true },
  desc: 'Return the number of nodes in the list pointed to by <code>p</code>. <b>Non-recursive.</b>',
  stub: 'template <typename T>\nint length(Node<T>* p) {\n    \n}\n',
  sol: C`template <typename T>
int length(Node<T>* p) {
    int n = 0;
    while (p != nullptr) {    // p is a copy: moving it is safe
        n++;
        p = p->next;
    }
    return n;
}`,
  hints: ['Single walker; the parameter itself can be the walker because it is passed by value.', 'Count while p != nullptr, advancing with p = p->next.', 'int n = 0;\nwhile (p != nullptr) { n++; p = ____; }\nreturn n;'],
  tests: [nt('empty', { p: [] }, 'cout << length(p) << endl;', { print: ['p'] }), nt('one', { p: [4] }, 'cout << length(p) << endl;', { print: ['p'] }), nt('three', { p: [1, 2, 3] }, 'cout << length(p) << endl;', { print: ['p'] })] });
ND({ id: 'node-sumList', fam: 'node-basics', title: 'sumList(p) — recursive', target: 'sumList', checks: { mustRecurse: true, maxDecls: 0 },
  desc: 'Return the sum of the elements (empty list → 0). <b>Recursive</b>, and <b>do not declare any local variables</b>.',
  stub: 'int sumList(Node<int>* p) {\n    \n}\n',
  sol: C`int sumList(Node<int>* p) {
    if (p == nullptr)
        return 0;
    return p->data + sumList(p->next);
}`,
  hints: ['Recursion on lists: the answer for p = (this node) combined with the answer for p->next.', 'Base case: empty list → 0. Recursive case: p->data + sumList(p->next).', 'if (p == nullptr) return ____;\nreturn ____ + sumList(____);'],
  tests: [nt('empty', { p: [] }, 'cout << sumList(p) << endl;', { print: ['p'] }), nt('one', { p: [5] }, 'cout << sumList(p) << endl;', { print: ['p'] }), nt('four', { p: [1, 2, 3, 4] }, 'cout << sumList(p) << endl;', { print: ['p'] })] });
ND({ id: 'node-printReverse', fam: 'node-basics', title: 'printReverse(p) — recursive', target: 'printReverse', checks: { mustRecurse: true, maxDecls: 0 },
  desc: 'Print the elements in <b>reverse</b> order, each followed by one space (<code>"3 2 1 "</code>). Recursive, no local variables.',
  stub: 'template <typename T>\nvoid printReverse(Node<T>* p) {\n    \n}\n',
  sol: C`template <typename T>
void printReverse(Node<T>* p) {
    if (p == nullptr)
        return;
    printReverse(p->next);      // first print the rest
    cout << p->data << " ";     // then this node
}`,
  hints: ['Where you put the print relative to the recursive call decides the order.', 'Recurse on p->next FIRST, then print p->data: the deepest call prints first.', 'if (p == nullptr) return;\nprintReverse(____);\ncout << ____ << " ";'],
  tests: [nt('three', { p: [1, 2, 3] }, 'printReverse(p); cout << endl;', { print: ['p'] }), nt('empty', { p: [] }, 'printReverse(p); cout << endl;', { print: ['p'] }), nt('one', { p: [7] }, 'printReverse(p); cout << endl;', { print: ['p'] })] });
ND({ id: 'node-maxOfList', fam: 'node-basics', title: 'maxOfList(p)', target: 'maxOfList', checks: { noRecursion: true },
  desc: 'Return the largest element of a <b>non-empty</b> list of integers. Non-recursive.',
  stub: 'int maxOfList(Node<int>* p) {\n    \n}\n',
  sol: C`int maxOfList(Node<int>* p) {
    int best = p->data;
    for (p = p->next; p != nullptr; p = p->next)
        if (p->data > best)
            best = p->data;
    return best;
}`,
  hints: ['Initialise with the first element (not with 0: all values may be negative).', 'best = p->data; then walk the rest and update best.', 'int best = p->data;\nfor (p = p->next; p != nullptr; p = p->next)\n    if (____) best = p->data;\nreturn best;'],
  tests: [nt('middle max', { p: [3, 9, 2] }, 'cout << maxOfList(p) << endl;', { print: ['p'] }), nt('single negative', { p: [-5] }, 'cout << maxOfList(p) << endl;', { print: ['p'] }), nt('all negative', { p: [-3, -1, -7] }, 'cout << maxOfList(p) << endl;', { print: ['p'] })] });
ND({ id: 'node-insertSorted', fam: 'node-basics', title: 'insertSorted(head, x)', target: 'insertSorted', checks: { noRecursion: true },
  desc: 'Insert <code>x</code> into a sorted list so it stays sorted. <code>head</code> is passed <b>by reference</b>: inserting at the front (and into an empty list) must update the caller\'s pointer.',
  stub: 'template <typename T>\nvoid insertSorted(Node<T>*& head, const T& x) {\n    \n}\n',
  sol: C`template <typename T>
void insertSorted(Node<T>*& head, const T& x) {
    Node<T>* n = new Node<T>;
    n->data = x;
    if (head == nullptr || x < head->data) {
        n->next = head;
        head = n;
        return;
    }
    Node<T>* p = head;
    while (p->next != nullptr && p->next->data < x)
        p = p->next;
    n->next = p->next;
    p->next = n;
}`,
  hints: ['Stop one before + front special case. Because Node has no constructor, set BOTH n->data and n->next.', 'Front case: head == nullptr or x < head->data → n->next = head; head = n. Otherwise walk while p->next->data < x and link n after p.', 'n->next = ____;\np->next = ____;'],
  tests: [nt('middle', { head: [1, 3, 5] }, 'insertSorted(head, 4);', { print: ['head'] }), nt('empty', { head: [] }, 'insertSorted(head, 2);', { print: ['head'] }), nt('front', { head: [5, 6] }, 'insertSorted(head, 1);', { print: ['head'] }), nt('back', { head: [5, 6] }, 'insertSorted(head, 9);', { print: ['head'] })] });

FAM('node-surgery', 'Node<T> surgery', 'algo', 'Deleting, reversing, merging and detecting cycles on raw head pointers.');
ND({ id: 'node-deleteFirst', fam: 'node-surgery', title: 'deleteFirst(head, x)', target: 'deleteFirst', checks: { noRecursion: true },
  desc: 'Delete the <b>first</b> node containing <code>x</code>, if any. The head case must work (head is a reference).',
  stub: 'template <typename T>\nvoid deleteFirst(Node<T>*& head, const T& x) {\n    \n}\n',
  sol: C`template <typename T>
void deleteFirst(Node<T>*& head, const T& x) {
    if (head == nullptr) return;
    if (head->data == x) {
        Node<T>* t = head;
        head = head->next;
        delete t;
        return;
    }
    Node<T>* prev = head;
    while (prev->next != nullptr && prev->next->data != x)
        prev = prev->next;
    if (prev->next != nullptr) {
        Node<T>* t = prev->next;
        prev->next = t->next;
        delete t;
    }
}`,
  hints: ['Front special case + stop one before.', 'If head matches, move head and delete the old one. Otherwise stop on the node whose NEXT matches (or the last node), and unlink prev->next if it exists.', 'Node<T>* t = prev->next;\nprev->next = ____;\ndelete t;'],
  tests: [nt('middle', { head: [1, 2, 3, 2] }, 'deleteFirst(head, 2);', { print: ['head'] }), nt('front', { head: [1, 2] }, 'deleteFirst(head, 1);', { print: ['head'] }), nt('empty', { head: [] }, 'deleteFirst(head, 1);', { print: ['head'] }), nt('only node', { head: [4] }, 'deleteFirst(head, 4);', { print: ['head'] }), nt('missing', { head: [1, 2] }, 'deleteFirst(head, 7);', { print: ['head'] })] });
ND({ id: 'node-reverseList', fam: 'node-surgery', title: 'reverseList(head)', target: 'reverseList', checks: { noNew: true, relink: true, noRecursion: true },
  desc: 'Reverse the list in place. No allocation; three <code>Node&lt;T&gt;*</code> locals are allowed.',
  stub: 'template <typename T>\nvoid reverseList(Node<T>*& head) {\n    \n}\n',
  sol: C`template <typename T>
void reverseList(Node<T>*& head) {
    Node<T>* prev = nullptr;
    Node<T>* curr = head;
    while (curr != nullptr) {
        Node<T>* nxt = curr->next;
        curr->next = prev;
        prev = curr;
        curr = nxt;
    }
    head = prev;
}`,
  hints: ['Same prev/curr/next pattern as IntList::reverse.', 'Save next, flip, advance; finally assign the caller\'s head (it is a reference).', 'Node<T>* nxt = curr->next;\ncurr->next = ____;\nprev = ____;\ncurr = ____;\n...\nhead = ____;'],
  tests: [nt('four', { head: [1, 2, 3, 4] }, 'reverseList(head);', { print: ['head'] }), nt('empty', { head: [] }, 'reverseList(head);', { print: ['head'] }), nt('one', { head: [1] }, 'reverseList(head);', { print: ['head'] })] });
ND({ id: 'node-reverseRec', fam: 'node-surgery', title: 'reverseRec(head) — recursive', target: 'reverseRec', checks: { noNew: true, relink: true, mustRecurse: true, maxDecls: 1 },
  desc: 'Reverse the list and return the new head. <b>Recursive</b>, no allocation, only <b>one</b> <code>Node&lt;T&gt;*</code> local.',
  stub: 'template <typename T>\nNode<T>* reverseRec(Node<T>* head) {\n    \n}\n',
  sol: C`template <typename T>
Node<T>* reverseRec(Node<T>* head) {
    if (head == nullptr || head->next == nullptr)
        return head;
    Node<T>* newHead = reverseRec(head->next);   // reverse the rest
    head->next->next = head;                     // old 2nd node now points back to me
    head->next = nullptr;
    return newHead;
}`,
  hints: ['Trust the recursion: reverseRec(head->next) returns the reversed rest, whose LAST node is head->next.', 'After the call, make head->next point back to head, then cut head->next. Forgetting the cut creates a 2-node cycle.', 'Node<T>* newHead = reverseRec(head->next);\nhead->next->next = ____;\nhead->next = ____;\nreturn newHead;'],
  tests: [nt('four', { h: [1, 2, 3, 4] }, 'h = reverseRec(h);', { print: ['h'] }), nt('empty', { h: [] }, 'h = reverseRec(h);', { print: ['h'] }), nt('one', { h: [1] }, 'h = reverseRec(h);', { print: ['h'] }), nt('two', { h: [1, 2] }, 'h = reverseRec(h);', { print: ['h'] })] });
ND({ id: 'node-mergeSorted', fam: 'node-surgery', title: 'mergeSorted(a, b)', target: 'mergeSorted', checks: { noNew: true, relink: true, noRecursion: true },
  desc: 'Merge two sorted lists into one sorted list and return its head. <b>No new nodes</b> — relink. On ties take from <code>a</code> first.',
  stub: 'template <typename T>\nNode<T>* mergeSorted(Node<T>* a, Node<T>* b) {\n    \n}\n',
  sol: C`template <typename T>
Node<T>* mergeSorted(Node<T>* a, Node<T>* b) {
    if (a == nullptr) return b;
    if (b == nullptr) return a;
    Node<T>* head;
    if (a->data <= b->data) { head = a; a = a->next; }
    else                    { head = b; b = b->next; }
    Node<T>* tail = head;
    while (a != nullptr && b != nullptr) {
        if (a->data <= b->data) { tail->next = a; a = a->next; }
        else                    { tail->next = b; b = b->next; }
        tail = tail->next;
    }
    tail->next = (a != nullptr) ? a : b;
    return head;
}`,
  hints: ['Two walkers + a tail pointer of the merged list.', 'Pick the head first, then repeatedly hang the smaller front node on tail. When one list runs out, attach the rest of the other in one step.', 'if (a->data <= b->data) { tail->next = a; a = ____; }\nelse { tail->next = b; b = ____; }\ntail = ____;'],
  tests: [nt('interleaved', { a: [1, 4, 6], b: [2, 3, 7, 8] }, 'Node<int>* m = mergeSorted(a, b);', { print: ['m'] }), nt('a empty', { a: [], b: [1, 2] }, 'Node<int>* m = mergeSorted(a, b);', { print: ['m'] }), nt('b empty', { a: [1, 2], b: [] }, 'Node<int>* m = mergeSorted(a, b);', { print: ['m'] }), nt('ties', { a: [2, 2], b: [2] }, 'Node<int>* m = mergeSorted(a, b);', { print: ['m'] }), nt('b starts smaller', { a: [3, 5], b: [1, 4, 9] }, 'Node<int>* m = mergeSorted(a, b);', { print: ['m'] })] });
ND({ id: 'node-hasCycle', fam: 'node-surgery', title: 'hasCycle(head) — Floyd', target: 'hasCycle', checks: { noRecursion: true, maxDecls: 2 },
  desc: 'Return <code>true</code> if some node\'s <code>next</code> points back to an earlier node. Use only two pointers (slow/fast). Open the visualizer on a cycle test: the last arrow goes back.',
  stub: 'template <typename T>\nbool hasCycle(Node<T>* head) {\n    \n}\n',
  sol: C`template <typename T>
bool hasCycle(Node<T>* head) {
    Node<T>* slow = head;
    Node<T>* fast = head;
    while (fast != nullptr && fast->next != nullptr) {
        slow = slow->next;
        fast = fast->next->next;
        if (slow == fast)
            return true;
    }
    return false;
}`,
  hints: ['Floyd: if there is a cycle, a pointer moving 2 steps eventually catches one moving 1 step.', 'Loop while fast and fast->next exist; move, THEN compare slow == fast (they are equal at the start).', 'slow = slow->next;\nfast = ____;\nif (____) return true;'],
  tests: [
    nt('cycle to node 1', { h: [1, 2, 3, 4] }, 'Node<int>* last = h->next->next->next;\nlast->next = h->next;             // 4 -> 2\ncout << hasCycle(h) << endl;\nlast->next = nullptr;              // break the cycle before freeing', { free: ['h'] }),
    nt('no cycle', { h: [1, 2, 3] }, 'cout << hasCycle(h) << endl;', { print: ['h'] }),
    nt('empty', { h: [] }, 'cout << hasCycle(h) << endl;', { free: ['h'] }),
    nt('self loop', { h: [5] }, 'h->next = h;\ncout << hasCycle(h) << endl;\nh->next = nullptr;', { free: ['h'] }),
  ] });

// ============================================================
//  DList (dummy head + tail)
// ============================================================
const DL = (o) => Q(Object.assign({ type: 'algo', style: 'lab', files: dllFiles(o.stub, o.sol), support: 'none' }, o));
FAM('dll-ops', 'Doubly linked list surgery', 'algo', 'With dummies there are no special cases, but every change touches next AND prev. print() shows both directions.');
DL({ id: 'dll-insertAt', fam: 'dll-ops', title: 'insertAt(index, value)', target: 'insertAt',
  desc: 'Insert <code>value</code> at position <code>index</code> (<code>0 &lt;= index &lt;= size()</code>). Set all four links.',
  stub: 'void DList::insertAt(int index, int value)\n{\n    /* TODO */\n}\n',
  sol: C`void DList::insertAt(int index, int value)
{
    DNode* before = head;
    for (int i = 0; i < index; i++)
        before = before->next;
    DNode* after = before->next;
    DNode* n = new DNode(value, before, after);
    before->next = n;
    after->prev = n;
}`,
  hints: ['Walk to the node BEFORE the position (start at the head dummy) — the dummy removes the front special case.', 'New node: prev = before, next = after. Then before->next and after->prev must point to it: four links in total.', 'DNode* n = new DNode(value, ____, ____);\nbefore->next = ____;\nafter->prev = ____;'],
  tests: [dllTest('middle', [1, 2, 3], 'insertAt(1, 9)'), dllTest('into empty', [], 'insertAt(0, 5)'), dllTest('front', [1, 2], 'insertAt(0, 0)'), dllTest('back', [1, 2], 'insertAt(2, 3)')] });
DL({ id: 'dll-removeAt', fam: 'dll-ops', title: 'removeAt(index)', target: 'removeAt',
  desc: 'Remove and delete the node at <code>index</code> (<code>0 &lt;= index &lt; size()</code>).',
  stub: 'void DList::removeAt(int index)\n{\n    /* TODO */\n}\n',
  sol: C`void DList::removeAt(int index)
{
    DNode* p = head->next;
    for (int i = 0; i < index; i++)
        p = p->next;
    p->prev->next = p->next;
    p->next->prev = p->prev;
    delete p;
}`,
  hints: ['In a DLL you can stand ON the node to remove: it knows both neighbours.', 'Bypass in both directions: p->prev->next = p->next and p->next->prev = p->prev, then delete p.', 'p->prev->next = ____;\np->next->prev = ____;\ndelete p;'],
  tests: [dllTest('middle', [1, 2, 3], 'removeAt(1)'), dllTest('first', [1, 2, 3], 'removeAt(0)'), dllTest('last', [1, 2, 3], 'removeAt(2)'), dllTest('only', [7], 'removeAt(0)')] });
DL({ id: 'dll-moveToFront', fam: 'dll-ops', title: 'moveToFront(value)', target: 'moveToFront', checks: { noNew: true, relink: true },
  desc: 'Move the <b>first</b> node with <code>value</code> right after the head dummy. Do nothing if absent. No new nodes.',
  stub: 'void DList::moveToFront(int value)\n{\n    /* TODO */\n}\n',
  sol: C`void DList::moveToFront(int value)
{
    DNode* p = head->next;
    while (p != tail && p->data != value)
        p = p->next;
    if (p == tail) return;
    p->prev->next = p->next;      // unlink
    p->next->prev = p->prev;
    p->next = head->next;         // link after head
    p->prev = head;
    head->next->prev = p;
    head->next = p;
}`,
  hints: ['= removeAt without delete + insertAt(0) with an existing node.', 'Unlink (2 assignments). Link after head (4 assignments). Order in the link step: set p\'s own pointers first, then head->next->prev, then head->next.', 'p->next = head->next;\np->prev = head;\nhead->next->prev = ____;\nhead->next = ____;'],
  tests: [dllTest('middle', [1, 2, 3, 2], 'moveToFront(2)'), dllTest('already first', [1, 2, 3], 'moveToFront(1)'), dllTest('last', [1, 2, 3], 'moveToFront(3)'), dllTest('missing', [1, 2], 'moveToFront(9)'), dllTest('empty', [], 'moveToFront(1)')] });
DL({ id: 'dll-swapWithNext', fam: 'dll-ops', title: 'swapWithNext(index)', target: 'swapWithNext', checks: { noNew: true, relink: true },
  desc: 'Swap the node at <code>index</code> with the following node by relinking (<code>index+1 &lt; size()</code>). Data swaps are not allowed.<br><code>1↔2↔3↔4</code>, index=1 ⇒ <code>1↔3↔2↔4</code>',
  stub: 'void DList::swapWithNext(int index)\n{\n    /* TODO */\n}\n',
  sol: C`void DList::swapWithNext(int index)
{
    DNode* a = head->next;
    for (int i = 0; i < index; i++)
        a = a->next;
    DNode* b = a->next;
    DNode* before = a->prev;
    DNode* after = b->next;
    before->next = b;
    b->prev = before;
    b->next = a;
    a->prev = b;
    a->next = after;
    after->prev = a;
}`,
  hints: ['Name all four nodes involved first: before, a, b, after. Then write the target picture: before ↔ b ↔ a ↔ after.', 'With four named pointers the order of the six assignments does not matter — that is why you save them first.', 'before->next = b;  b->prev = before;\nb->next = ____;    a->prev = ____;\na->next = ____;    after->prev = ____;'],
  tests: [dllTest('middle', [1, 2, 3, 4], 'swapWithNext(1)'), dllTest('only two', [1, 2], 'swapWithNext(0)'), dllTest('last pair', [1, 2, 3], 'swapWithNext(1)'), dllTest('first pair', [1, 2, 3], 'swapWithNext(0)')] });
FAM('dll-ends', 'Doubly linked list from both ends', 'algo', 'A tail dummy lets you walk backwards with prev.');
DL({ id: 'dll-isPalindrome', fam: 'dll-ends', title: 'isPalindrome()', target: 'isPalindrome',
  desc: 'Return <code>true</code> if the list reads the same forwards and backwards. Walk from both ends.',
  stub: 'bool DList::isPalindrome() const\n{\n    /* TODO */\n}\n',
  sol: C`bool DList::isPalindrome() const
{
    DNode* l = head->next;
    DNode* r = tail->prev;
    while (l != r && l->prev != r) {   // stop when they meet or cross
        if (l->data != r->data)
            return false;
        l = l->next;
        r = r->prev;
    }
    return true;
}`,
  hints: ['Two walkers moving towards each other.', 'Stop when they meet (odd length) or have just crossed (even length: l->prev == r).', 'while (l != r && ____) {\n    if (l->data != r->data) return false;\n    l = l->next; r = r->prev;\n}'],
  tests: [dllTest('odd', [1, 2, 1], 'isPalindrome()', { ret: 1 }), dllTest('even', [1, 2, 2, 1], 'isPalindrome()', { ret: 1 }), dllTest('no', [1, 2, 3], 'isPalindrome()', { ret: 1 }), dllTest('empty', [], 'isPalindrome()', { ret: 1 }), dllTest('two different', [1, 2], 'isPalindrome()', { ret: 1 })] });
DL({ id: 'dll-sumBetween', fam: 'dll-ends', title: 'sumBetween(from, to)', target: 'sumBetween',
  desc: 'Sum the values from the first node with value <code>from</code> (searching from the front) to the first node with value <code>to</code> searching <b>from the back</b> with prev, inclusive. Assume both exist and from\'s node is not after to\'s node.',
  stub: 'int DList::sumBetween(int from, int to) const\n{\n    /* TODO */\n}\n',
  sol: C`int DList::sumBetween(int from, int to) const
{
    DNode* l = head->next;
    while (l->data != from) l = l->next;
    DNode* r = tail->prev;
    while (r->data != to) r = r->prev;
    int sum = 0;
    for (DNode* p = l; p != r->next; p = p->next)
        sum += p->data;
    return sum;
}`,
  hints: ['One forward search with next, one backward search with prev, then a walk between them.', 'The walk must include r: loop until p == r->next.', 'for (DNode* p = l; p != ____; p = p->next) sum += p->data;'],
  tests: [dllTest('inner range', [1, 2, 3, 4, 5], 'sumBetween(2, 4)', { ret: 1 }), dllTest('same value ends', [5, 1, 5], 'sumBetween(5, 5)', { ret: 1 }), dllTest('single', [7], 'sumBetween(7, 7)', { ret: 1 })] });
DL({ id: 'dll-reverse', fam: 'dll-ends', title: 'reverse()', target: 'reverse', checks: { noNew: true, relink: true },
  desc: 'Reverse the list by relinking. Hint: swap <code>prev</code> and <code>next</code> in every node — then decide what happens to the dummies.',
  stub: 'void DList::reverse()\n{\n    /* TODO */\n}\n',
  sol: C`void DList::reverse()
{
    DNode* p = head;
    while (p != nullptr) {            // swap the arrows of every node, dummies included
        DNode* tmp = p->next;
        p->next = p->prev;
        p->prev = tmp;
        p = tmp;                      // continue along the OLD next
    }
    DNode* t = head;                  // the dummies swapped roles
    head = tail;
    tail = t;
}`,
  hints: ['In a DLL, reversing = swapping prev and next in every node.', 'If you swap the dummies too, the old tail dummy becomes the first node: swap the head and tail members at the end. Advance using the OLD next (saved before the swap).', 'DNode* tmp = p->next;\np->next = p->prev;\np->prev = tmp;\np = ____;\n...\nswap head and tail'],
  tests: [dllTest('three', [1, 2, 3], 'reverse()'), dllTest('empty', [], 'reverse()'), dllTest('one', [1], 'reverse()'), dllTest('two', [1, 2], 'reverse()')] });
DL({ id: 'dll-removeDuplicates', fam: 'dll-ends', title: 'removeDuplicates() — unsorted', target: 'removeDuplicates',
  desc: 'Keep only the first occurrence of every value; delete the later ones.<br><code>3↔1↔3↔2↔1</code> ⇒ <code>3↔1↔2</code>',
  stub: 'void DList::removeDuplicates()\n{\n    /* TODO */\n}\n',
  sol: C`void DList::removeDuplicates()
{
    for (DNode* p = head->next; p != tail; p = p->next) {
        DNode* q = p->next;
        while (q != tail) {
            DNode* nxt = q->next;          // save before a possible delete
            if (q->data == p->data) {
                q->prev->next = q->next;
                q->next->prev = q->prev;
                delete q;
            }
            q = nxt;
        }
    }
}`,
  hints: ['Nested walkers: for each node p, scan everything after it with q.', 'When q matches p, unlink q in both directions and delete it — so save q->next BEFORE deleting.', 'DNode* nxt = q->next;\nif (q->data == p->data) { q->prev->next = ____; q->next->prev = ____; delete q; }\nq = nxt;'],
  tests: [dllTest('mixed', [3, 1, 3, 2, 1], 'removeDuplicates()'), dllTest('empty', [], 'removeDuplicates()'), dllTest('all equal', [5, 5, 5], 'removeDuplicates()'), dllTest('none', [1, 2, 3], 'removeDuplicates()')] });
// ============================================================
//  Question bank — restricted Stack / Queue clients
// ============================================================
const AD = (o) => Q(Object.assign({ type: 'adt', style: 'exam', files: adtFiles(o.stub, o.sol, o), support: 'adt' }, o));
function at(name, setup, stmt, prints) {
  let c = '';
  for (const [kind, nm, vals, T] of setup) c += kind === 'S' ? mkS(nm, vals, T) : mkQ(nm, vals, T);
  c += '    cout << boolalpha;\n';
  c += '    try {\n' + stmt.split('\n').map(l => '        ' + l).join('\n') + '\n    } catch (StackException& e) { cout << "StackException" << endl; }\n      catch (QueueException& e) { cout << "QueueException" << endl; }\n';
  for (const p of prints) c += p[0] === 'S' ? `    cout << "${p.slice(2)}: "; printStack(${p.slice(2)});\n` : `    cout << "${p.slice(2)}: "; printQueue(${p.slice(2)});\n`;
  return { name, code: c };
}

FAM('stk-scan', 'Stack: empty, inspect, restore', 'adt', 'Pop everything into a temp stack (reversed!), then push it back. Restore even when you throw.');
AD({ id: 'stk-size', fam: 'stk-scan', title: 'size(S)', target: 'size', checks: { noRecursion: true, maxStacks: 1 },
  desc: 'Return the number of elements in <code>S</code>. Non-recursive; you may declare <b>one</b> extra <code>Stack&lt;T&gt;</code> and scalars. <b>S must be restored</b> to its original state.',
  stub: 'template <class T>\nint size(Stack<T>& S) {\n    \n}\n',
  sol: C`template <class T>
int size(Stack<T>& S) {
    Stack<T> temp;
    int n = 0;
    while (!S.isEmpty()) {
        temp.push(S.pop());
        n++;
    }
    while (!temp.isEmpty())
        S.push(temp.pop());
    return n;
}`,
  hints: ['Empty S into temp while counting, then move everything back.', 'Moving S → temp reverses the order; moving temp → S reverses it again, so S ends exactly as it started.', 'while (!S.isEmpty()) { temp.push(S.pop()); n++; }\nwhile (____) S.push(____);'],
  tests: [at('three', [['S', 'S', [1, 2, 3]]], 'cout << size(S) << endl;', ['S S']), at('empty', [['S', 'S', []]], 'cout << size(S) << endl;', ['S S']), at('one', [['S', 'S', [5]]], 'cout << size(S) << endl;', ['S S'])] });
AD({ id: 'stk-equal', fam: 'stk-scan', title: 'equalStacks(A, B)', target: 'equalStacks', checks: { noRecursion: true, maxStacks: 1 },
  desc: 'Return <code>true</code> if A and B contain equal elements in the same order. <b>Both</b> stacks must be restored. One extra <code>Stack&lt;T&gt;</code>.',
  stub: 'template <class T>\nbool equalStacks(Stack<T>& A, Stack<T>& B) {\n    \n}\n',
  sol: C`template <class T>
bool equalStacks(Stack<T>& A, Stack<T>& B) {
    Stack<T> temp;
    bool eq = true;
    while (!A.isEmpty() && !B.isEmpty()) {
        T a = A.pop();
        T b = B.pop();
        if (a != b) eq = false;
        temp.push(a);          // save as a pair: a first,
        temp.push(b);          // then b
    }
    if (!A.isEmpty() || !B.isEmpty()) eq = false;
    while (!temp.isEmpty()) {
        B.push(temp.pop());    // reverse order: b comes out first
        A.push(temp.pop());
    }
    return eq;
}`,
  hints: ['One temp stack can hold BOTH stacks\' elements if you push them as pairs.', 'Do not stop at the first difference (you still need to restore). After the loop, if one stack is non-empty the sizes differ. When restoring, pairs come out in reverse: b first, then a.', 'temp.push(a); temp.push(b);\n...\nwhile (!temp.isEmpty()) { B.push(temp.pop()); ____; }'],
  tests: [at('equal', [['S', 'A', [1, 2, 3]], ['S', 'B', [1, 2, 3]]], 'cout << equalStacks(A, B) << endl;', ['S A', 'S B']), at('B taller', [['S', 'A', [1, 2]], ['S', 'B', [1, 2, 3]]], 'cout << equalStacks(A, B) << endl;', ['S A', 'S B']), at('A has extra at the bottom', [['S', 'A', [9, 1, 2]], ['S', 'B', [1, 2]]], 'cout << equalStacks(A, B) << endl;', ['S A', 'S B']), at('differ', [['S', 'A', [1, 2, 3]], ['S', 'B', [1, 9, 3]]], 'cout << equalStacks(A, B) << endl;', ['S A', 'S B']), at('both empty', [['S', 'A', []], ['S', 'B', []]], 'cout << equalStacks(A, B) << endl;', ['S A', 'S B'])] });
AD({ id: 'stk-kthFromBottom', fam: 'stk-scan', title: 'kthFromBottom(S, k)', target: 'kthFromBottom', checks: { noRecursion: true, maxStacks: 1 },
  desc: 'Return the k-th element from the <b>bottom</b> (<code>k &gt;= 1</code>). If there is no such element throw <code>StackException</code> — but even then S must be restored first. One extra Stack.<br>Throw with <code>throw StackException("...");</code>',
  stub: 'template <class T>\nT kthFromBottom(Stack<T>& S, int k) {\n    \n}\n',
  sol: C`template <class T>
T kthFromBottom(Stack<T>& S, int k) {
    Stack<T> temp;
    int n = 0;
    while (!S.isEmpty()) {          // temp's top = S's bottom
        temp.push(S.pop());
        n++;
    }
    T result = T();
    bool found = false;
    int i = 1;
    while (!temp.isEmpty()) {       // refill and catch the k-th on the way
        T v = temp.pop();
        if (i == k) { result = v; found = true; }
        S.push(v);
        i++;
    }
    if (!found)
        throw StackException("kthFromBottom: no such element");
    return result;
}`,
  hints: ['After moving S into temp, temp\'s top is S\'s bottom — so counting while you move back counts from the bottom.', 'Remember the value when the counter equals k; throw only AFTER S has been refilled.', 'while (!temp.isEmpty()) {\n    T v = temp.pop();\n    if (i == k) { result = v; found = true; }\n    S.push(v); i++;\n}\nif (!found) throw ____;'],
  tests: [at('k = 1', [['S', 'S', [10, 20, 30, 40]]], 'cout << kthFromBottom(S, 1) << endl;', ['S S']), at('k = 4 (top)', [['S', 'S', [10, 20, 30, 40]]], 'cout << kthFromBottom(S, 4) << endl;', ['S S']), at('k = 2', [['S', 'S', [10, 20, 30, 40]]], 'cout << kthFromBottom(S, 2) << endl;', ['S S']), at('too large: throws, S restored', [['S', 'S', [10, 20]]], 'cout << kthFromBottom(S, 3) << endl;', ['S S'])] });
AD({ id: 'stk-removeAll', fam: 'stk-scan', title: 'removeAllOccurrences(S, x)', target: 'removeAllOccurrences', checks: { noRecursion: true, maxStacks: 1 },
  desc: 'Remove every occurrence of <code>x</code> from S; the other elements keep their relative order. Non-recursive; one extra Stack.',
  stub: 'template <class T>\nvoid removeAllOccurrences(Stack<T>& S, const T& x) {\n    \n}\n',
  sol: C`template <class T>
void removeAllOccurrences(Stack<T>& S, const T& x) {
    Stack<T> temp;
    while (!S.isEmpty()) {
        T v = S.pop();
        if (v != x)
            temp.push(v);
    }
    while (!temp.isEmpty())
        S.push(temp.pop());
}`,
  hints: ['Filter while emptying, then refill.', 'Only the elements != x go to temp; refilling from temp restores the original order of the survivors.', 'T v = S.pop();\nif (____) temp.push(v);'],
  tests: [at('several', [['S', 'S', [1, 2, 1, 3, 1]]], 'removeAllOccurrences(S, 1);', ['S S']), at('empty', [['S', 'S', []]], 'removeAllOccurrences(S, 1);', ['S S']), at('all', [['S', 'S', [2, 2]]], 'removeAllOccurrences(S, 2);', ['S S']), at('none', [['S', 'S', [4, 5]]], 'removeAllOccurrences(S, 9);', ['S S'])] });

FAM('stk-rec', 'Stack recursion (the call stack is your temp)', 'adt', 'pop → recurse → push back. No extra structure: the recursion holds the popped values.');
AD({ id: 'stk-sum', fam: 'stk-rec', title: 'sumStack(S) — recursive', target: 'sumStack', checks: { mustRecurse: true, maxStacks: 0 },
  desc: 'Return the sum of the elements. <b>Recursive</b>; no other data structures; S must be restored.',
  stub: 'int sumStack(Stack<int>& S) {\n    \n}\n',
  sol: C`int sumStack(Stack<int>& S) {
    if (S.isEmpty())
        return 0;
    int top = S.pop();
    int rest = sumStack(S);
    S.push(top);                 // put it back
    return top + rest;
}`,
  hints: ['pop → recurse → push. Each call keeps one popped value in a local variable.', 'Base case: empty → 0. Push the popped value back AFTER the recursive call returns, so the order is restored.', 'int top = S.pop();\nint rest = sumStack(S);\nS.push(____);\nreturn ____;'],
  tests: [at('three', [['S', 'S', [1, 2, 3]]], 'cout << sumStack(S) << endl;', ['S S']), at('empty', [['S', 'S', []]], 'cout << sumStack(S) << endl;', ['S S']), at('negative', [['S', 'S', [-4, 10]]], 'cout << sumStack(S) << endl;', ['S S'])] });
AD({ id: 'stk-count', fam: 'stk-rec', title: 'countOccurrences(S, x)', target: 'countOccurrences', checks: { mustRecurse: true, maxStacks: 0 },
  desc: 'Return how many times <code>x</code> occurs in S. Recursive; only the Stack interface; restore S.',
  stub: 'template <class T>\nint countOccurrences(Stack<T>& S, const T& x) {\n    \n}\n',
  sol: C`template <class T>
int countOccurrences(Stack<T>& S, const T& x) {
    if (S.isEmpty())
        return 0;
    T top = S.pop();
    int c = countOccurrences(S, x) + (top == x ? 1 : 0);
    S.push(top);
    return c;
}`,
  hints: ['Same skeleton as sumStack.', 'count(rest) + (top == x ? 1 : 0), then push top back.', 'T top = S.pop();\nint c = countOccurrences(S, x) + ____;\nS.push(top);\nreturn c;'],
  tests: [at('three ones', [['S', 'S', [1, 2, 1, 1]]], 'cout << countOccurrences(S, 1) << endl;', ['S S']), at('empty', [['S', 'S', []]], 'cout << countOccurrences(S, 1) << endl;', ['S S']), at('none', [['S', 'S', [3, 4]]], 'cout << countOccurrences(S, 5) << endl;', ['S S'])] });
AD({ id: 'stk-bottom', fam: 'stk-rec', title: 'bottom(S)', target: 'bottom', checks: { mustRecurse: true, maxStacks: 0 },
  desc: 'Return the <b>bottom</b> element of a non-empty stack. Recursive; restore S; no other structures.',
  stub: 'template <class T>\nT bottom(Stack<T>& S) {\n    \n}\n',
  sol: C`template <class T>
T bottom(Stack<T>& S) {
    T top = S.pop();
    T result;
    if (S.isEmpty())
        result = top;           // top was the bottom
    else
        result = bottom(S);
    S.push(top);
    return result;
}`,
  hints: ['The base case is "after popping, the stack is empty" — then the popped value was the bottom.', 'Do not return before pushing back; store the answer in a local first.', 'T top = S.pop();\nT result;\nif (S.isEmpty()) result = ____; else result = ____;\nS.push(top);\nreturn result;'],
  tests: [at('three', [['S', 'S', [7, 2, 3]]], 'cout << bottom(S) << endl;', ['S S']), at('one', [['S', 'S', [5]]], 'cout << bottom(S) << endl;', ['S S'])] });
AD({ id: 'stk-insertAtBottom', fam: 'stk-rec', title: 'insertAtBottom(S, x)', target: 'insertAtBottom', checks: { mustRecurse: true, maxStacks: 0 },
  desc: 'Insert <code>x</code> at the <b>bottom</b> of S; everything else stays in order. Recursive; no other structures.',
  stub: 'template <class T>\nvoid insertAtBottom(Stack<T>& S, const T& x) {\n    \n}\n',
  sol: C`template <class T>
void insertAtBottom(Stack<T>& S, const T& x) {
    if (S.isEmpty()) {
        S.push(x);
        return;
    }
    T top = S.pop();
    insertAtBottom(S, x);
    S.push(top);
}`,
  hints: ['When the stack is empty, "the bottom" is simply the top: push x.', 'Otherwise pop, insert into the smaller stack, push back.', 'if (S.isEmpty()) { S.push(x); return; }\nT top = S.pop();\ninsertAtBottom(____, x);\nS.push(top);'],
  tests: [at('three', [['S', 'S', [1, 2, 3]]], 'insertAtBottom(S, 9);', ['S S']), at('empty', [['S', 'S', []]], 'insertAtBottom(S, 4);', ['S S'])] });
AD({ id: 'stk-reverseRec', fam: 'stk-rec', title: 'reverseStackRec(S)', target: 'reverseStackRec', checks: { mustRecurse: true, maxStacks: 0 },
  given: C`// given
template <class T>
void insertAtBottom(Stack<T>& S, const T& x) {
    if (S.isEmpty()) { S.push(x); return; }
    T top = S.pop();
    insertAtBottom(S, x);
    S.push(top);
}

`,
  desc: 'Reverse S. <b>Recursive</b>, no other structures. <code>insertAtBottom</code> is given in the file.',
  stub: 'template <class T>\nvoid reverseStackRec(Stack<T>& S) {\n    \n}\n',
  sol: C`template <class T>
void reverseStackRec(Stack<T>& S) {
    if (S.isEmpty())
        return;
    T top = S.pop();
    reverseStackRec(S);          // reverse the rest
    insertAtBottom(S, top);      // old top goes to the bottom
}`,
  hints: ['Two recursions: reverse the rest, then put the old top at the bottom.', 'This is O(n²): each insertAtBottom is O(n).', 'T top = S.pop();\nreverseStackRec(S);\ninsertAtBottom(____, ____);'],
  tests: [at('four', [['S', 'S', [1, 2, 3, 4]]], 'reverseStackRec(S);', ['S S']), at('empty', [['S', 'S', []]], 'reverseStackRec(S);', ['S S'])] });
AD({ id: 'stk-sortRec', fam: 'stk-rec', title: 'sortStackRec(S)', target: 'sortStackRec', checks: { mustRecurse: true, maxStacks: 0 },
  desc: 'Sort S so the <b>largest</b> element is on top. Recursive, no other structures. Write a helper <code>insertSorted(S, x)</code> that inserts x into an already sorted stack.',
  stub: 'void sortStackRec(Stack<int>& S) {\n    \n}\n',
  sol: C`void insertSortedStack(Stack<int>& S, int x) {
    if (S.isEmpty() || S.peek() <= x) {
        S.push(x);
        return;
    }
    int top = S.pop();
    insertSortedStack(S, x);
    S.push(top);
}

void sortStackRec(Stack<int>& S) {
    if (S.isEmpty())
        return;
    int top = S.pop();
    sortStackRec(S);             // sort the rest
    insertSortedStack(S, top);   // insert top in its place
}`,
  hints: ['Recursive insertion sort: sort(rest), then insert(top) into the sorted rest.', 'insertSorted(S, x): if S is empty or S.peek() <= x, push x; otherwise pop, insert into the rest, push back.', 'void insertSortedStack(Stack<int>& S, int x) {\n    if (S.isEmpty() || ____) { S.push(x); return; }\n    int top = S.pop();\n    insertSortedStack(S, x);\n    S.push(top);\n}'],
  tests: [at('mixed', [['S', 'S', [3, 1, 4, 1, 5]]], 'sortStackRec(S);', ['S S']), at('sorted', [['S', 'S', [1, 2, 3]]], 'sortStackRec(S);', ['S S']), at('reversed', [['S', 'S', [3, 2, 1]]], 'sortStackRec(S);', ['S S']), at('empty', [['S', 'S', []]], 'sortStackRec(S);', ['S S'])] });

FAM('que-sentinel', 'Queue: one full rotation', 'adt', 'No size(): enqueue a sentinel and rotate until it comes back. Every element is re-enqueued, so order is preserved.');
AD({ id: 'que-sum', fam: 'que-sentinel', title: 'sumQueue(Q)', target: 'sumQueue', checks: { noRecursion: true, maxQueues: 0, maxStacks: 0 },
  desc: 'Q holds only <b>positive</b> integers. Return the sum; Q must be restored (same elements, same order). No other structures.',
  stub: 'int sumQueue(Queue<int>& Q) {\n    \n}\n',
  sol: C`int sumQueue(Queue<int>& Q) {
    int sum = 0;
    Q.enqueue(-1);                   // end-of-round marker
    int v = Q.dequeue();
    while (v != -1) {
        sum += v;
        Q.enqueue(v);                // back to the end, order preserved
        v = Q.dequeue();
    }
    return sum;
}`,
  hints: ['Positive numbers ⇒ -1 can never be a real element: use it as a sentinel.', 'Enqueue -1, then dequeue/process/enqueue until you dequeue the -1 (do not re-enqueue it).', 'Q.enqueue(-1);\nint v = Q.dequeue();\nwhile (v != -1) { sum += v; Q.enqueue(v); v = ____; }'],
  tests: [at('three', [['Q', 'Q', [1, 2, 3]]], 'cout << sumQueue(Q) << endl;', ['Q Q']), at('empty', [['Q', 'Q', []]], 'cout << sumQueue(Q) << endl;', ['Q Q']), at('one', [['Q', 'Q', [10]]], 'cout << sumQueue(Q) << endl;', ['Q Q'])] });
AD({ id: 'que-contains', fam: 'que-sentinel', title: 'contains(Q, x)', target: 'contains', checks: { noRecursion: true, maxQueues: 0, maxStacks: 0 },
  desc: 'Positive integers. Return <code>true</code> if x occurs in Q. Restore Q. Trap: returning as soon as you find x leaves the queue rotated.',
  stub: 'bool contains(Queue<int>& Q, int x) {\n    \n}\n',
  sol: C`bool contains(Queue<int>& Q, int x) {
    bool found = false;
    Q.enqueue(-1);
    int v = Q.dequeue();
    while (v != -1) {
        if (v == x) found = true;    // finish the round, do not return early
        Q.enqueue(v);
        v = Q.dequeue();
    }
    return found;
}`,
  hints: ['Sentinel round with a boolean flag.', 'Never return from inside the loop: the queue would be left half-rotated.', 'if (v == x) found = ____;'],
  tests: [at('found', [['Q', 'Q', [1, 2, 3]]], 'cout << contains(Q, 2) << endl;', ['Q Q']), at('missing', [['Q', 'Q', [1, 2, 3]]], 'cout << contains(Q, 4) << endl;', ['Q Q']), at('empty', [['Q', 'Q', []]], 'cout << contains(Q, 1) << endl;', ['Q Q'])] });
AD({ id: 'que-isSorted', fam: 'que-sentinel', title: 'isSorted(Q)', target: 'isSorted', checks: { noRecursion: true, maxQueues: 0, maxStacks: 0 },
  desc: 'Positive integers. Return <code>true</code> if Q is non-decreasing from front to back. Restore Q.',
  stub: 'bool isSorted(Queue<int>& Q) {\n    \n}\n',
  sol: C`bool isSorted(Queue<int>& Q) {
    bool sorted = true;
    int prev = 0;                    // smaller than any positive value
    Q.enqueue(-1);
    int v = Q.dequeue();
    while (v != -1) {
        if (v < prev) sorted = false;
        prev = v;
        Q.enqueue(v);
        v = Q.dequeue();
    }
    return sorted;
}`,
  hints: ['Sentinel round + remember the previous value.', 'Initialise prev to something smaller than any element (0 works for positives).', 'if (v < prev) sorted = false;\nprev = ____;'],
  tests: [at('sorted', [['Q', 'Q', [1, 2, 2, 5]]], 'cout << isSorted(Q) << endl;', ['Q Q']), at('unsorted', [['Q', 'Q', [3, 1]]], 'cout << isSorted(Q) << endl;', ['Q Q']), at('empty', [['Q', 'Q', []]], 'cout << isSorted(Q) << endl;', ['Q Q'])] });
AD({ id: 'que-moveAllToBack', fam: 'que-sentinel', title: 'moveAllToBack(Q, X)', target: 'moveAllToBack', checks: { noRecursion: true, maxQueues: 0, maxStacks: 0, maxDecls: 2 },
  desc: 'Positive integers. Move every X to the back, keeping the order of the others. <code>[3 7 3 5 3]</code>, X=3 ⇒ <code>[7 5 3 3 3]</code>. <b>Do not declare variables</b> other than the given <code>num</code> and <code>count</code>.',
  stub: 'void moveAllToBack(Queue<int>& Q, int X) {\n    int num;\n    int count;\n\n    \n}\n',
  sol: C`void moveAllToBack(Queue<int>& Q, int X) {
    int num;
    int count;
    count = 0;
    Q.enqueue(-1);
    num = Q.dequeue();
    while (num != -1) {
        if (num == X) count++;       // drop it, but count it
        else Q.enqueue(num);
        num = Q.dequeue();
    }
    while (count > 0) {
        Q.enqueue(X);
        count--;
    }
}`,
  hints: ['You do not need to move the X values themselves — you only need to know how many there were.', 'In the sentinel round, re-enqueue everything except X and count the X\'s; afterwards enqueue X that many times.', 'if (num == X) count++;\nelse Q.enqueue(num);\n...\nwhile (count > 0) { Q.enqueue(X); count--; }'],
  tests: [at('exam example', [['Q', 'Q', [3, 7, 3, 5, 3]]], 'moveAllToBack(Q, 3);', ['Q Q']), at('empty', [['Q', 'Q', []]], 'moveAllToBack(Q, 3);', ['Q Q']), at('no X', [['Q', 'Q', [1, 2]]], 'moveAllToBack(Q, 3);', ['Q Q'])] });
AD({ id: 'que-deleteLast', fam: 'que-sentinel', title: 'deleteLastOccurrence(Q, X)', target: 'deleteLastOccurrence', checks: { noRecursion: true, maxQueues: 0, maxStacks: 0 },
  desc: 'Positive integers. Delete only the <b>last</b> occurrence of X; everything else stays in order. If X does not occur, Q is unchanged. No other structures.',
  stub: 'void deleteLastOccurrence(Queue<int>& Q, int X) {\n    \n}\n',
  sol: C`void deleteLastOccurrence(Queue<int>& Q, int X) {
    int count = 0;
    Q.enqueue(-1);                    // round 1: count the X's
    int v = Q.dequeue();
    while (v != -1) {
        if (v == X) count++;
        Q.enqueue(v);
        v = Q.dequeue();
    }
    int seen = 0;
    Q.enqueue(-1);                    // round 2: skip the count-th X
    v = Q.dequeue();
    while (v != -1) {
        if (v == X) seen++;
        if (!(v == X && seen == count))
            Q.enqueue(v);
        v = Q.dequeue();
    }
}`,
  hints: ['A queue cannot look ahead, so you cannot know an X is the last one when you meet it. Use two rounds.', 'Round 1 counts the X\'s. Round 2 counts again and skips the X whose number equals the total.', 'if (v == X) seen++;\nif (!(v == X && seen == ____)) Q.enqueue(v);'],
  tests: [at('middle', [['Q', 'Q', [1, 3, 2, 3, 4]]], 'deleteLastOccurrence(Q, 3);', ['Q Q']), at('missing', [['Q', 'Q', [1, 2]]], 'deleteLastOccurrence(Q, 3);', ['Q Q']), at('only', [['Q', 'Q', [3]]], 'deleteLastOccurrence(Q, 3);', ['Q Q']), at('all X', [['Q', 'Q', [3, 3, 3]]], 'deleteLastOccurrence(Q, 3);', ['Q Q'])] });

FAM('mix', 'Stack + Queue together', 'adt', 'A stack in the middle reverses; a queue in the middle keeps the order.');
AD({ id: 'mix-reverseQueue', fam: 'mix', title: 'reverseQueue(Q)', target: 'reverseQueue', checks: { noRecursion: true, maxStacks: 1, maxQueues: 0 },
  desc: 'Reverse Q using one <code>Stack&lt;int&gt;</code>.',
  stub: 'void reverseQueue(Queue<int>& Q) {\n    \n}\n',
  sol: C`void reverseQueue(Queue<int>& Q) {
    Stack<int> s;
    while (!Q.isEmpty())
        s.push(Q.dequeue());
    while (!s.isEmpty())
        Q.enqueue(s.pop());
}`,
  hints: ['queue → stack → queue reverses.', 'Dequeue everything onto the stack, then pop everything back into the queue.', 'while (!Q.isEmpty()) s.push(____);\nwhile (!s.isEmpty()) Q.enqueue(____);'],
  tests: [at('three', [['Q', 'Q', [1, 2, 3]]], 'reverseQueue(Q);', ['Q Q']), at('empty', [['Q', 'Q', []]], 'reverseQueue(Q);', ['Q Q'])] });
AD({ id: 'mix-reverseStack', fam: 'mix', title: 'reverseStack(S) — with a Queue', target: 'reverseStack', checks: { noRecursion: true, maxQueues: 1, maxStacks: 0 },
  desc: 'Reverse S. You may declare only <b>one</b> <code>Queue&lt;T&gt;</code>.',
  stub: 'template <class T>\nvoid reverseStack(Stack<T>& S) {\n    \n}\n',
  sol: C`template <class T>
void reverseStack(Stack<T>& S) {
    Queue<T> q;
    while (!S.isEmpty())
        q.enqueue(S.pop());      // top first
    while (!q.isEmpty())
        S.push(q.dequeue());     // old top is pushed first → ends at the bottom
}`,
  hints: ['stack → queue → stack reverses.', 'The old top is dequeued first, so it is pushed first and ends at the bottom.', 'while (!S.isEmpty()) q.enqueue(____);\nwhile (!q.isEmpty()) S.push(____);'],
  tests: [at('three', [['S', 'S', [1, 2, 3]]], 'reverseStack(S);', ['S S']), at('empty', [['S', 'S', []]], 'reverseStack(S);', ['S S'])] });
AD({ id: 'mix-reverseFirstK', fam: 'mix', title: 'reverseFirstK(Q, k, n)', target: 'reverseFirstK', checks: { noRecursion: true, maxStacks: 1, maxQueues: 0 },
  desc: 'Q holds exactly n elements. Reverse the first k (0 ≤ k ≤ n); the other n−k stay behind them in original order. One <code>Stack&lt;int&gt;</code>.<br><code>[1 2 3 4 5]</code>, k=3 ⇒ <code>[3 2 1 4 5]</code>',
  stub: 'void reverseFirstK(Queue<int>& Q, int k, int n) {\n    \n}\n',
  sol: C`void reverseFirstK(Queue<int>& Q, int k, int n) {
    Stack<int> s;
    for (int i = 0; i < k; i++)
        s.push(Q.dequeue());
    while (!s.isEmpty())
        Q.enqueue(s.pop());          // reversed k go to the back
    for (int i = 0; i < n - k; i++)
        Q.enqueue(Q.dequeue());      // rotate the rest behind them
}`,
  hints: ['Reverse the first k with the stack; they land at the BACK of the queue.', 'Then rotate the remaining n−k elements (dequeue + enqueue) so the reversed block comes to the front.', 'for (int i = 0; i < n - k; i++) Q.enqueue(____);'],
  tests: [at('k = 3', [['Q', 'Q', [1, 2, 3, 4, 5]]], 'reverseFirstK(Q, 3, 5);', ['Q Q']), at('k = 0', [['Q', 'Q', [1, 2, 3]]], 'reverseFirstK(Q, 0, 3);', ['Q Q']), at('k = n', [['Q', 'Q', [1, 2, 3]]], 'reverseFirstK(Q, 3, 3);', ['Q Q'])] });
AD({ id: 'mix-rotate', fam: 'mix', title: 'rotate(Q, k)', target: 'rotate', checks: { noRecursion: true, maxQueues: 0, maxStacks: 0, maxDecls: 2 },
  desc: 'Move the first k elements, in order, to the back (0 ≤ k ≤ number of elements). Only the given <code>i</code> and <code>num</code> may be declared.',
  stub: 'void rotate(Queue<int>& Q, int k) {\n    int i;\n    int num;\n\n    \n}\n',
  sol: C`void rotate(Queue<int>& Q, int k) {
    int i;
    int num;
    for (i = 0; i < k; i++) {
        num = Q.dequeue();
        Q.enqueue(num);
    }
}`,
  hints: ['A queue rotation is dequeue + enqueue.', 'Repeat it k times.', 'for (i = 0; i < k; i++) { num = Q.dequeue(); Q.enqueue(____); }'],
  tests: [at('k = 2', [['Q', 'Q', [1, 2, 3, 4, 5]]], 'rotate(Q, 2);', ['Q Q']), at('k = 0', [['Q', 'Q', [1, 2]]], 'rotate(Q, 0);', ['Q Q']), at('k = n', [['Q', 'Q', [1, 2]]], 'rotate(Q, 2);', ['Q Q'])] });
AD({ id: 'mix-interleaveHalves', fam: 'mix', title: 'interleaveHalves(Q)', target: 'interleaveHalves', checks: { noRecursion: true, maxQueues: 1, maxStacks: 0 },
  desc: 'Q holds an even number of positive integers. Interleave the first half with the second half: <code>[1 2 3 4 5 6]</code> ⇒ <code>[1 4 2 5 3 6]</code>. One extra <code>Queue&lt;int&gt;</code>.',
  stub: 'void interleaveHalves(Queue<int>& Q) {\n    \n}\n',
  sol: C`void interleaveHalves(Queue<int>& Q) {
    int n = 0;
    Q.enqueue(-1);
    int v = Q.dequeue();
    while (v != -1) { n++; Q.enqueue(v); v = Q.dequeue(); }
    Queue<int> first;
    for (int i = 0; i < n / 2; i++)
        first.enqueue(Q.dequeue());     // first half aside
    while (!first.isEmpty()) {
        Q.enqueue(first.dequeue());     // one from the first half
        Q.enqueue(Q.dequeue());         // one from the second half
    }
}`,
  hints: ['You need n: count it with a sentinel round first.', 'Move the first n/2 into the extra queue. Then alternately enqueue one from the extra queue and rotate one from Q.', 'while (!first.isEmpty()) {\n    Q.enqueue(first.dequeue());\n    Q.enqueue(____);\n}'],
  tests: [at('six', [['Q', 'Q', [1, 2, 3, 4, 5, 6]]], 'interleaveHalves(Q);', ['Q Q']), at('two', [['Q', 'Q', [1, 2]]], 'interleaveHalves(Q);', ['Q Q']), at('empty', [['Q', 'Q', []]], 'interleaveHalves(Q);', ['Q Q'])] });
AD({ id: 'mix-palindrome', fam: 'mix', title: 'isPalindrome(Queue<char>& Q)', target: 'isPalindrome', checks: { noRecursion: true, maxStacks: 1, maxQueues: 0 },
  desc: 'Return <code>true</code> if Q reads the same front-to-back and back-to-front. One <code>Stack&lt;char&gt;</code>; Q must be restored; <code>\'$\'</code> never occurs in Q.',
  stub: 'bool isPalindrome(Queue<char>& Q) {\n    \n}\n',
  sol: C`bool isPalindrome(Queue<char>& Q) {
    Stack<char> s;
    Q.enqueue('$');                  // round 1: copy everything onto the stack
    char c = Q.dequeue();
    while (c != '$') {
        s.push(c);
        Q.enqueue(c);
        c = Q.dequeue();
    }
    bool pal = true;                 // round 2: front (queue) vs back (stack)
    Q.enqueue('$');
    c = Q.dequeue();
    while (c != '$') {
        if (c != s.pop()) pal = false;
        Q.enqueue(c);
        c = Q.dequeue();
    }
    return pal;
}`,
  hints: ['The stack gives you the elements in reverse; the queue gives them in order.', 'Round 1: copy every element onto the stack (and back into Q). Round 2: compare each dequeued element with s.pop().', 'while (c != \'$\') {\n    if (c != ____) pal = false;\n    Q.enqueue(c);\n    c = Q.dequeue();\n}'],
  tests: [at('aba', [['Q', 'Q', ['a', 'b', 'a'], 'char']], 'cout << isPalindrome(Q) << endl;', ['Q Q']), at('ab', [['Q', 'Q', ['a', 'b'], 'char']], 'cout << isPalindrome(Q) << endl;', ['Q Q']), at('empty', [['Q', 'Q', [], 'char']], 'cout << isPalindrome(Q) << endl;', ['Q Q']), at('xyyx', [['Q', 'Q', ['x', 'y', 'y', 'x'], 'char']], 'cout << isPalindrome(Q) << endl;', ['Q Q'])] });
AD({ id: 'mix-sortStack', fam: 'mix', title: 'sortStack(S) — iterative', target: 'sortStack', checks: { noRecursion: true, maxStacks: 1 },
  desc: 'Sort S so the <b>smallest</b> element ends on top. One extra <code>Stack&lt;int&gt;</code>; non-recursive (think insertion sort).',
  stub: 'void sortStack(Stack<int>& S) {\n    \n}\n',
  sol: C`void sortStack(Stack<int>& S) {
    Stack<int> sorted;               // kept with the LARGEST on top
    while (!S.isEmpty()) {
        int x = S.pop();
        while (!sorted.isEmpty() && sorted.peek() > x)
            S.push(sorted.pop());    // make room for x
        sorted.push(x);
    }
    while (!sorted.isEmpty())
        S.push(sorted.pop());        // largest goes in first → smallest on top
}`,
  hints: ['Keep the extra stack sorted at all times (insertion sort).', 'Pop x from S; move every element of sorted that is greater than x back to S; push x. At the end move sorted back into S (this reverses the order).', 'int x = S.pop();\nwhile (!sorted.isEmpty() && ____) S.push(sorted.pop());\nsorted.push(x);'],
  tests: [at('mixed', [['S', 'S', [3, 1, 4, 1, 5]]], 'sortStack(S);', ['S S']), at('empty', [['S', 'S', []]], 'sortStack(S);', ['S S']), at('descending', [['S', 'S', [3, 2, 1]]], 'sortStack(S);', ['S S'])] });

FAM('parse', 'Stacks for parsing', 'app', 'Scan characters once; the stack holds what is still open or pending.');
AD({ id: 'parse-balanced', fam: 'parse', title: 'isBalanced(expr)', target: 'isBalanced', type: 'app', checks: { noRecursion: true, maxStacks: 1 },
  desc: 'Return <code>true</code> if <code>()</code>, <code>[]</code>, <code>{}</code> in the C string are balanced and properly nested. Other characters are ignored. One <code>Stack&lt;char&gt;</code>.',
  stub: 'bool isBalanced(const char* expr) {\n    \n}\n',
  sol: C`bool isBalanced(const char* expr) {
    Stack<char> s;
    for (int i = 0; expr[i] != '\0'; i++) {
        char c = expr[i];
        if (c == '(' || c == '[' || c == '{')
            s.push(c);
        else if (c == ')' || c == ']' || c == '}') {
            if (s.isEmpty()) return false;
            char open = s.pop();
            if ((c == ')' && open != '(') || (c == ']' && open != '[') || (c == '}' && open != '{'))
                return false;
        }
    }
    return s.isEmpty();
}`,
  hints: ['Push openers; on a closer, the top must be its matching opener.', 'Three failure cases: closer with an empty stack, mismatched pair, and openers left over at the end.', 'if (s.isEmpty()) return false;\nchar open = s.pop();\nif (/* not matching */) return false;\n...\nreturn ____;'],
  tests: [at('nested', [], 'cout << isBalanced("{a[(b)]c}") << endl;', []), at('mismatch', [], 'cout << isBalanced("(]") << endl;', []), at('unclosed', [], 'cout << isBalanced("((") << endl;', []), at('extra closer', [], 'cout << isBalanced("())") << endl;', []), at('crossed', [], 'cout << isBalanced("([)]") << endl;', []), at('empty', [], 'cout << isBalanced("") << endl;', [])] });
AD({ id: 'parse-postfix', fam: 'parse', title: 'evalPostfix(expr)', target: 'evalPostfix', type: 'app', checks: { noRecursion: true, maxStacks: 1 },
  desc: 'Evaluate a valid postfix expression of single digits and <code>+ - *</code>: <code>"234*+"</code> = 14. One <code>Stack&lt;int&gt;</code>.',
  stub: 'int evalPostfix(const char* expr) {\n    \n}\n',
  sol: C`int evalPostfix(const char* expr) {
    Stack<int> s;
    for (int i = 0; expr[i] != '\0'; i++) {
        char c = expr[i];
        if (c >= '0' && c <= '9')
            s.push(c - '0');
        else {
            int op2 = s.pop();       // the RIGHT operand comes out first
            int op1 = s.pop();
            if (c == '+') s.push(op1 + op2);
            else if (c == '-') s.push(op1 - op2);
            else s.push(op1 * op2);
        }
    }
    return s.pop();
}`,
  hints: ['Operands are pushed; an operator pops two and pushes the result.', 'The first pop is the RIGHT operand (matters for -). c - \'0\' converts a digit char to int.', 'int op2 = s.pop();\nint op1 = s.pop();\nif (c == \'-\') s.push(____);'],
  tests: [at('234*+', [], 'cout << evalPostfix("234*+") << endl;', []), at('52-', [], 'cout << evalPostfix("52-") << endl;', []), at('single', [], 'cout << evalPostfix("7") << endl;', []), at('93-4*', [], 'cout << evalPostfix("93-4*") << endl;', [])] });
AD({ id: 'parse-infix', fam: 'parse', title: 'infixToPostfix(expr)', target: 'infixToPostfix', type: 'app', checks: { noRecursion: true, maxStacks: 1 },
  desc: 'Print the postfix form of an infix expression with single-letter operands, <code>+ - * /</code> and parentheses (left-associative, * / bind tighter). One <code>Stack&lt;char&gt;</code>.<br><code>a+b*c</code> ⇒ <code>abc*+</code>, <code>(a+b)*c</code> ⇒ <code>ab+c*</code>',
  stub: 'void infixToPostfix(const char* expr) {\n    // print the result with cout, then a newline\n    \n}\n',
  sol: C`int prec(char op) {
    if (op == '*' || op == '/') return 2;
    if (op == '+' || op == '-') return 1;
    return 0;                         // '('
}

void infixToPostfix(const char* expr) {
    Stack<char> s;
    for (int i = 0; expr[i] != '\0'; i++) {
        char c = expr[i];
        if (c >= 'a' && c <= 'z')
            cout << c;
        else if (c == '(')
            s.push(c);
        else if (c == ')') {
            while (s.peek() != '(')
                cout << s.pop();
            s.pop();                  // discard '('
        } else {                      // operator
            while (!s.isEmpty() && prec(s.peek()) >= prec(c))
                cout << s.pop();
            s.push(c);
        }
    }
    while (!s.isEmpty())
        cout << s.pop();
    cout << endl;
}`,
  hints: ['Operands go straight to the output; operators wait on the stack until something with lower precedence (or a closing parenthesis) forces them out.', 'On an operator: pop and print while the top has precedence >= the current one (left-associative), then push. On \')\': pop and print until \'(\', discard \'(\'. At the end, pop everything.', 'while (!s.isEmpty() && prec(s.peek()) >= prec(c))\n    cout << s.pop();\ns.push(c);'],
  tests: [at('a+b*c', [], 'infixToPostfix("a+b*c");', []), at('(a+b)*c', [], 'infixToPostfix("(a+b)*c");', []), at('a-b-c', [], 'infixToPostfix("a-b-c");', []), at('a*(b+c)/d', [], 'infixToPostfix("a*(b+c)/d");', [])] });
// ============================================================
//  Question bank — implementations (whole classes, method by method)
// ============================================================
// A class is defined once: header + ordered method list {key, stub, sol}.
// Each question chooses which methods are TODO; the rest are given (implemented).
function implFile(methods, todo, prefix, hide) {
  const st = [], so = [];
  hide = hide || {};
  for (const m of methods) {
    const isTodo = todo.includes(m.key);
    st.push(isTodo ? m.stub : hide[m.key] ? hiddenStub(m, hide[m.key]) : m.sol);
    so.push(!isTodo && hide[m.key] ? hiddenStub(m, hide[m.key]) : m.sol);
  }
  const head = prefix || '';
  return { starter: head + st.join('\n\n') + '\n', solution: head + so.join('\n\n') + '\n' };
}
// declare a TODO stub quickly: signature + body comment (+ dummy return so it compiles)
function stubOf(sig, ret) { return sig + ' {\n    // TODO\n' + (ret ? '    ' + ret + '\n' : '') + '}'; }
function M(key, sig, body, ret) { return { key, sig, ret, stub: stubOf(sig, ret), sol: sig + ' {\n' + body + '\n}' }; }
function hiddenStub(m, title) { return m.sig + ' {\n    // not part of this question — you write it in "' + title + '"\n' + (m.ret ? '    ' + m.ret + '\n' : '') + '}'; }
// groups: [[title, keys], ...]; group 0 is the base question (given to its siblings), every other sibling group is hidden
function hideFor(groups, mine) { const h = {}; groups.forEach(([t, keys], i) => { if (i !== 0 && i !== mine) for (const k of keys) h[k] = t; }); return h; }
const IMPL = (o) => Q(Object.assign({ type: 'impl', support: 'none' }, o));
function T_(name, lines, exc) { return { name, code: opsCode(lines, exc), display: lines.map(l => l.startsWith('!') ? l.slice(1) : l).join('\n') + '\n// (each statement runs inside try { ... } catch (' + exc.join(' / ') + '& e) — a throw prints only the exception TYPE, e.g. "' + exc[0] + '". Your message text is never checked.)' }; }

// ============================================================
//  LinkedList<T>: head + tail + size, no dummy
// ============================================================
const LL_H = C`#ifndef LINKED_LIST_H
#define LINKED_LIST_H

#include <iostream>
#include "Exception.h"

template <class T>
struct LLNode {
    T data;
    LLNode<T>* next;
    LLNode(const T& d, LLNode<T>* n = NULL) : data(d), next(n) {}
};

// NO dummy node. Invariants you must keep after EVERY operation:
//   empty list  <=>  head == NULL && tail == NULL && size == 0
//   tail points to the last node and tail->next == NULL
template <class T>
class LinkedList {
private:
    LLNode<T>* head;
    LLNode<T>* tail;
    size_t size;

public:
    LinkedList();
    LinkedList(const LinkedList<T>& other);
    LinkedList<T>& operator=(const LinkedList<T>& other);
    ~LinkedList();

    void PushFront(const T& value);
    void PushBack(const T& value);
    T PopFront();                       // throws EmptyCollectionException
    T PopBack();                        // throws EmptyCollectionException
    const T& Front() const;             // throws EmptyCollectionException
    const T& Back() const;              // throws EmptyCollectionException
    bool IsEmpty() const;
    size_t GetSize() const;
    void Clear();

    T Get(size_t index) const;                    // throws IndexOutOfRangeException
    void InsertAt(size_t index, const T& value);  // 0..size allowed; else throws
    T RemoveAt(size_t index);                     // throws IndexOutOfRangeException
    size_t RemoveAll(const T& value);             // returns how many were removed

    template <class U>
    friend std::ostream& operator<<(std::ostream& os, const LinkedList<U>& list);
};

// GIVEN — prints the list, the stored size, and what tail points to
template <class T>
std::ostream& operator<<(std::ostream& os, const LinkedList<T>& list) {
    os << "[";
    for (LLNode<T>* p = list.head; p != NULL; p = p->next) {
        os << p->data;
        if (p->next != NULL) os << ", ";
    }
    os << "] size=" << list.size;
    if (list.tail != NULL) os << " tail=" << list.tail->data;
    else os << " tail=NULL";
    return os;
}

#include "LinkedList_impl.h"
#endif
`;
const LL_M = [
  M('ctor', 'template <class T>\nLinkedList<T>::LinkedList()', '    head = NULL;\n    tail = NULL;\n    size = 0;'),
  M('dtor', 'template <class T>\nLinkedList<T>::~LinkedList()', '    Clear();'),
  M('copy', 'template <class T>\nLinkedList<T>::LinkedList(const LinkedList<T>& other)', '    head = NULL;\n    tail = NULL;\n    size = 0;\n    for (LLNode<T>* p = other.head; p != NULL; p = p->next)\n        PushBack(p->data);'),
  M('assign', 'template <class T>\nLinkedList<T>& LinkedList<T>::operator=(const LinkedList<T>& other)', '    if (this != &other) {\n        Clear();\n        for (LLNode<T>* p = other.head; p != NULL; p = p->next)\n            PushBack(p->data);\n    }\n    return *this;', 'return *this;'),
  M('PushFront', 'template <class T>\nvoid LinkedList<T>::PushFront(const T& value)', '    head = new LLNode<T>(value, head);\n    if (tail == NULL)          // list was empty\n        tail = head;\n    size++;'),
  M('PushBack', 'template <class T>\nvoid LinkedList<T>::PushBack(const T& value)', '    LLNode<T>* n = new LLNode<T>(value);\n    if (tail == NULL)\n        head = tail = n;\n    else {\n        tail->next = n;\n        tail = n;\n    }\n    size++;'),
  M('PopFront', 'template <class T>\nT LinkedList<T>::PopFront()', '    if (head == NULL)\n        throw EmptyCollectionException();\n    LLNode<T>* old = head;\n    T value = old->data;\n    head = head->next;\n    if (head == NULL)          // removed the last node\n        tail = NULL;\n    delete old;\n    size--;\n    return value;', 'return T();'),
  M('PopBack', 'template <class T>\nT LinkedList<T>::PopBack()', '    if (head == NULL)\n        throw EmptyCollectionException();\n    T value = tail->data;\n    if (head == tail) {        // single node\n        delete head;\n        head = tail = NULL;\n    } else {\n        LLNode<T>* p = head;\n        while (p->next != tail)    // stop one before the tail\n            p = p->next;\n        delete tail;\n        tail = p;\n        tail->next = NULL;\n    }\n    size--;\n    return value;', 'return T();'),
  M('Front', 'template <class T>\nconst T& LinkedList<T>::Front() const', '    if (head == NULL)\n        throw EmptyCollectionException();\n    return head->data;', 'return head->data;'),
  M('Back', 'template <class T>\nconst T& LinkedList<T>::Back() const', '    if (tail == NULL)\n        throw EmptyCollectionException();\n    return tail->data;', 'return tail->data;'),
  M('IsEmpty', 'template <class T>\nbool LinkedList<T>::IsEmpty() const', '    return size == 0;', 'return false;'),
  M('GetSize', 'template <class T>\nsize_t LinkedList<T>::GetSize() const', '    return size;', 'return 0;'),
  M('Clear', 'template <class T>\nvoid LinkedList<T>::Clear()', '    while (head != NULL) {\n        LLNode<T>* nxt = head->next;\n        delete head;\n        head = nxt;\n    }\n    tail = NULL;\n    size = 0;'),
  M('Get', 'template <class T>\nT LinkedList<T>::Get(size_t index) const', '    if (index >= size)\n        throw IndexOutOfRangeException();\n    LLNode<T>* p = head;\n    for (size_t i = 0; i < index; i++)\n        p = p->next;\n    return p->data;', 'return T();'),
  M('InsertAt', 'template <class T>\nvoid LinkedList<T>::InsertAt(size_t index, const T& value)', '    if (index > size)\n        throw IndexOutOfRangeException();\n    if (index == 0) { PushFront(value); return; }\n    if (index == size) { PushBack(value); return; }\n    LLNode<T>* prev = head;\n    for (size_t i = 0; i < index - 1; i++)\n        prev = prev->next;\n    prev->next = new LLNode<T>(value, prev->next);\n    size++;'),
  M('RemoveAt', 'template <class T>\nT LinkedList<T>::RemoveAt(size_t index)', '    if (index >= size)\n        throw IndexOutOfRangeException();\n    if (index == 0) return PopFront();\n    LLNode<T>* prev = head;\n    for (size_t i = 0; i < index - 1; i++)\n        prev = prev->next;\n    LLNode<T>* victim = prev->next;\n    T value = victim->data;\n    prev->next = victim->next;\n    if (victim == tail)        // removed the last node\n        tail = prev;\n    delete victim;\n    size--;\n    return value;', 'return T();'),
  M('RemoveAll', 'template <class T>\nsize_t LinkedList<T>::RemoveAll(const T& value)', '    size_t removed = 0;\n    while (head != NULL && head->data == value) {\n        PopFront();\n        removed++;\n    }\n    if (head == NULL) return removed;\n    LLNode<T>* prev = head;\n    while (prev->next != NULL) {\n        if (prev->next->data == value) {\n            LLNode<T>* victim = prev->next;\n            prev->next = victim->next;\n            if (victim == tail) tail = prev;\n            delete victim;\n            size--;\n            removed++;\n        } else\n            prev = prev->next;\n    }\n    return removed;', 'return 0;'),
];
const LL_EXC = ['EmptyCollectionException', 'IndexOutOfRangeException'];
const LL_G = [['LinkedList<T>: core operations', ['dtor', 'PushFront', 'PushBack', 'PopFront', 'Front', 'Back', 'IsEmpty', 'GetSize', 'Clear']], ['LinkedList<T>: PopBack + rule of three', ['PopBack', 'copy', 'assign']], ['LinkedList<T>: Get / InsertAt / RemoveAt', ['Get', 'InsertAt', 'RemoveAt']], ['LinkedList<T>: RemoveAll keeping tail', ['RemoveAll']]];
function llFiles(todo) {
  const mine = LL_G.findIndex(g => g[1].includes(todo[0]));
  const f = implFile(LL_M, todo, '#ifndef LINKED_LIST_IMPL_H\n#define LINKED_LIST_IMPL_H\n\n#include "LinkedList.h"\n\n', mine === 0 ? hideFor(LL_G, 0) : hideFor(LL_G, mine));
  f.starter += '\n#endif\n'; f.solution += '\n#endif\n';
  return [{ name: 'LinkedList_impl.h', starter: f.starter, solution: f.solution }, { name: 'LinkedList.h', locked: true, src: LL_H }, { name: 'Exception.h', locked: true, src: HW_EXC }];
}
FAM('impl-ll', 'LinkedList<T> — head, tail, size (no dummy)', 'impl', 'A template class with three members that must agree. Every operation keeps head, tail and size consistent.');
IMPL({ id: 'impl-ll-core', fam: 'impl-ll', style: 'hw', title: 'LinkedList<T>: core operations', files: llFiles(['dtor', 'PushFront', 'PushBack', 'PopFront', 'Front', 'Back', 'IsEmpty', 'GetSize', 'Clear']),
  desc: 'Implement the destructor, <code>PushFront</code>, <code>PushBack</code>, <code>PopFront</code>, <code>Front</code>, <code>Back</code>, <code>IsEmpty</code>, <code>GetSize</code> and <code>Clear</code> in <code>LinkedList_impl.h</code>. Empty-collection accesses throw <code>EmptyCollectionException</code>. The given <code>operator&lt;&lt;</code> also prints <code>size</code> and <code>tail</code>, so a stale tail shows up in the output.',
  hints: ['Two special cases drive everything: the list becomes non-empty (head AND tail must be set) and the list becomes empty (head AND tail must be NULL).', 'PushBack: O(1) through tail. PopFront: after moving head, if head became NULL then tail must become NULL too. Clear: delete every node (save next first), then reset head, tail, size. The destructor can just call Clear().', 'template <class T>\nvoid LinkedList<T>::PushBack(const T& value) {\n    LLNode<T>* n = new LLNode<T>(value);\n    if (tail == NULL) head = tail = n;\n    else { tail->next = n; tail = ____; }\n    size++;\n}'],
  tests: [
    T_('LinkedList 1: Destructor', ['!LinkedList<int>* l = new LinkedList<int>();', 'l->PushBack(1); l->PushBack(2); l->PushFront(0);', 'cout << *l << endl;', '!delete l;'], LL_EXC),
    T_('LinkedList 2: PushFront/PushBack', ['!LinkedList<int> l;', 'l.PushBack(2);', 'l.PushFront(1);', 'l.PushBack(3);', 'cout << l << endl;'], LL_EXC),
    T_('LinkedList 3: PopFront down to empty', ['!LinkedList<int> l;', 'l.PushBack(1); l.PushBack(2);', 'cout << l.PopFront() << endl;', 'cout << l.PopFront() << endl;', 'cout << l << endl;', 'l.PushBack(9);', 'cout << l << endl;', 'cout << l.PopFront() << endl;'], LL_EXC),
    T_('LinkedList 4: Front/Back/IsEmpty/GetSize', ['!LinkedList<string> l;', 'cout << boolalpha << l.IsEmpty() << " " << l.GetSize() << endl;', 'l.PushBack("b"); l.PushFront("a");', 'cout << l.Front() << " " << l.Back() << " " << l.IsEmpty() << " " << l.GetSize() << endl;'], LL_EXC),
    T_('LinkedList 5: empty exceptions', ['!LinkedList<int> l;', 'cout << l.PopFront() << endl;', 'cout << l.Front() << endl;', 'cout << l.Back() << endl;'], LL_EXC),
    T_('LinkedList 6: Clear and reuse', ['!LinkedList<int> l;', 'l.PushBack(1); l.PushBack(2); l.PushBack(3);', 'l.Clear();', 'cout << l << endl;', 'l.PushFront(5);', 'cout << l << endl;'], LL_EXC),
  ] });
IMPL({ id: 'impl-ll-rule3', fam: 'impl-ll', style: 'hw', title: 'LinkedList<T>: PopBack + rule of three', files: llFiles(['PopBack', 'copy', 'assign']),
  desc: 'Implement <code>PopBack</code> (the list has no prev pointers: stop one before the tail), the <b>copy constructor</b> and <b>operator=</b> (deep copies; handle self-assignment; release the old nodes).',
  hints: ['PopBack needs the node before the tail → walk from head until p->next == tail. Single-node list is special.', 'Copy constructor: the new object is garbage at first — initialise head/tail/size BEFORE copying. operator=: check this != &other, Clear() the old content, copy, return *this.', 'template <class T>\nLinkedList<T>& LinkedList<T>::operator=(const LinkedList<T>& other) {\n    if (this != &other) {\n        Clear();\n        for (LLNode<T>* p = other.head; p != NULL; p = p->next) ____;\n    }\n    return *this;\n}'],
  tests: [
    T_('LinkedList 7: PopBack', ['!LinkedList<int> l;', 'l.PushBack(1); l.PushBack(2); l.PushBack(3);', 'cout << l.PopBack() << endl;', 'cout << l << endl;', 'cout << l.PopBack() << endl;', 'cout << l.PopBack() << endl;', 'cout << l << endl;', 'cout << l.PopBack() << endl;'], LL_EXC),
    T_('LinkedList 8: copy constructor is deep', ['!LinkedList<int> a;', 'a.PushBack(1); a.PushBack(2);', '!LinkedList<int> b(a);', 'b.PushBack(3);', 'a.PopFront();', 'cout << a << endl;', 'cout << b << endl;'], LL_EXC),
    T_('LinkedList 9: operator= (deep, releases old)', ['!LinkedList<int> a, b;', 'a.PushBack(1); a.PushBack(2);', 'b.PushBack(7); b.PushBack(8); b.PushBack(9);', 'b = a;', 'a.PushBack(5);', 'cout << a << endl;', 'cout << b << endl;'], LL_EXC),
    T_('LinkedList 10: self-assignment and empty copy', ['!LinkedList<int> a, e;', 'a.PushBack(4);', 'a = a;', 'cout << a << endl;', 'a = e;', 'cout << a << endl;', '!LinkedList<int> c(e);', 'cout << c << endl;'], LL_EXC),
  ] });
IMPL({ id: 'impl-ll-index', fam: 'impl-ll', style: 'hw', title: 'LinkedList<T>: Get / InsertAt / RemoveAt', files: llFiles(['Get', 'InsertAt', 'RemoveAt']),
  desc: 'Implement index-based access. <code>Get</code> and <code>RemoveAt</code> accept <code>0..size-1</code>; <code>InsertAt</code> accepts <code>0..size</code>. Anything else throws <code>IndexOutOfRangeException</code>. Watch the tail when you insert or remove at the end.',
  hints: ['Reuse what exists: index 0 → PushFront/PopFront, index == size → PushBack. The general case is "stop one before".', 'size_t is unsigned: a negative index cannot occur, but index > size must throw. In RemoveAt, if the removed node was the tail, the predecessor becomes the tail.', 'LLNode<T>* victim = prev->next;\nprev->next = victim->next;\nif (victim == tail) tail = ____;\ndelete victim;\nsize--;'],
  tests: [
    T_('LinkedList 11: Get', ['!LinkedList<int> l;', 'l.PushBack(10); l.PushBack(20); l.PushBack(30);', 'cout << l.Get(0) << " " << l.Get(2) << endl;', 'cout << l.Get(3) << endl;'], LL_EXC),
    T_('LinkedList 12: InsertAt everywhere', ['!LinkedList<int> l;', 'l.InsertAt(0, 2);', 'l.InsertAt(0, 1);', 'l.InsertAt(2, 4);', 'l.InsertAt(2, 3);', 'cout << l << endl;', 'l.InsertAt(9, 9);'], LL_EXC),
    T_('LinkedList 13: RemoveAt keeps tail', ['!LinkedList<int> l;', 'l.PushBack(1); l.PushBack(2); l.PushBack(3);', 'cout << l.RemoveAt(2) << endl;', 'cout << l << endl;', 'l.PushBack(4);', 'cout << l.RemoveAt(0) << endl;', 'cout << l << endl;', 'cout << l.RemoveAt(5) << endl;'], LL_EXC),
  ] });
IMPL({ id: 'impl-ll-removeAll', fam: 'impl-ll', style: 'hw', title: 'LinkedList<T>: RemoveAll keeping tail', files: llFiles(['RemoveAll']),
  desc: 'Remove every node equal to <code>value</code> and return how many were removed. The classic bug: removing the last node and leaving <code>tail</code> pointing at freed memory — the given <code>operator&lt;&lt;</code> prints <code>tail</code>, so it shows.',
  hints: ['The usual removeAll (front loop + prev walk) plus size and tail bookkeeping.', 'Front matches: you may reuse PopFront (it already fixes tail/size). Inside the walk, if the victim is the tail, tail = prev.', 'if (prev->next->data == value) {\n    LLNode<T>* victim = prev->next;\n    prev->next = victim->next;\n    if (victim == tail) tail = ____;\n    delete victim; size--; removed++;\n}'],
  tests: [
    T_('LinkedList 14: RemoveAll middle and end', ['!LinkedList<int> l;', 'l.PushBack(1); l.PushBack(2); l.PushBack(1); l.PushBack(3); l.PushBack(1);', 'cout << l.RemoveAll(1) << endl;', 'cout << l << endl;', 'l.PushBack(7);', 'cout << l << endl;'], LL_EXC),
    T_('LinkedList 15: RemoveAll everything', ['!LinkedList<int> l;', 'l.PushBack(5); l.PushBack(5);', 'cout << l.RemoveAll(5) << endl;', 'cout << l << endl;', 'l.PushBack(6);', 'cout << l << endl;'], LL_EXC),
    T_('LinkedList 16: RemoveAll none', ['!LinkedList<int> l;', 'l.PushBack(1); l.PushBack(2);', 'cout << l.RemoveAll(9) << endl;', 'cout << l << endl;'], LL_EXC),
  ] });

// ============================================================
//  Deque<T> on a doubly linked list with dummy head + tail
// ============================================================
const DQ_H = C`#ifndef DEQUE_H
#define DEQUE_H

#include <iostream>
#include "Exception.h"

template <class T>
struct DNode {
    T data;
    DNode<T>* prev;
    DNode<T>* next;
    DNode(const T& d = T(), DNode<T>* p = NULL, DNode<T>* n = NULL) : data(d), prev(p), next(n) {}
};

// head and tail are DUMMY nodes. Empty deque: head <-> tail.
template <class T>
class Deque {
private:
    DNode<T>* head;
    DNode<T>* tail;
    size_t size;

public:
    Deque();
    Deque(const Deque<T>& other);
    Deque<T>& operator=(const Deque<T>& other);
    ~Deque();

    void PushFront(const T& value);
    void PushBack(const T& value);
    T PopFront();                 // throws EmptyCollectionException
    T PopBack();                  // throws EmptyCollectionException
    const T& Front() const;       // throws EmptyCollectionException
    const T& Back() const;        // throws EmptyCollectionException
    bool IsEmpty() const;
    size_t GetSize() const;
    void Clear();

    void Reverse();
    size_t RemoveAll(const T& value);

    template <class U>
    friend std::ostream& operator<<(std::ostream& os, const Deque<U>& d);
};

// GIVEN — prints forwards via next and backwards via prev
template <class T>
std::ostream& operator<<(std::ostream& os, const Deque<T>& d) {
    os << "[";
    for (DNode<T>* p = d.head->next; p != d.tail; p = p->next) {
        os << p->data;
        if (p->next != d.tail) os << ", ";
    }
    os << "] back:";
    for (DNode<T>* p = d.tail->prev; p != d.head; p = p->prev)
        os << " " << p->data;
    os << " size=" << d.size;
    return os;
}

#include "Deque_impl.h"
#endif
`;
const DQ_M = [
  M('ctor', 'template <class T>\nDeque<T>::Deque()', '    head = new DNode<T>();\n    tail = new DNode<T>();\n    head->next = tail;\n    tail->prev = head;\n    size = 0;'),
  M('copy', 'template <class T>\nDeque<T>::Deque(const Deque<T>& other)', '    head = new DNode<T>();\n    tail = new DNode<T>();\n    head->next = tail;\n    tail->prev = head;\n    size = 0;\n    for (DNode<T>* p = other.head->next; p != other.tail; p = p->next)\n        PushBack(p->data);'),
  M('assign', 'template <class T>\nDeque<T>& Deque<T>::operator=(const Deque<T>& other)', '    if (this != &other) {\n        Clear();\n        for (DNode<T>* p = other.head->next; p != other.tail; p = p->next)\n            PushBack(p->data);\n    }\n    return *this;', 'return *this;'),
  M('dtor', 'template <class T>\nDeque<T>::~Deque()', '    Clear();\n    delete head;\n    delete tail;'),
  M('PushFront', 'template <class T>\nvoid Deque<T>::PushFront(const T& value)', '    DNode<T>* n = new DNode<T>(value, head, head->next);\n    head->next->prev = n;\n    head->next = n;\n    size++;'),
  M('PushBack', 'template <class T>\nvoid Deque<T>::PushBack(const T& value)', '    DNode<T>* n = new DNode<T>(value, tail->prev, tail);\n    tail->prev->next = n;\n    tail->prev = n;\n    size++;'),
  M('PopFront', 'template <class T>\nT Deque<T>::PopFront()', '    if (size == 0)\n        throw EmptyCollectionException();\n    DNode<T>* n = head->next;\n    T value = n->data;\n    head->next = n->next;\n    n->next->prev = head;\n    delete n;\n    size--;\n    return value;', 'return T();'),
  M('PopBack', 'template <class T>\nT Deque<T>::PopBack()', '    if (size == 0)\n        throw EmptyCollectionException();\n    DNode<T>* n = tail->prev;\n    T value = n->data;\n    tail->prev = n->prev;\n    n->prev->next = tail;\n    delete n;\n    size--;\n    return value;', 'return T();'),
  M('Front', 'template <class T>\nconst T& Deque<T>::Front() const', '    if (size == 0)\n        throw EmptyCollectionException();\n    return head->next->data;', 'return head->data;'),
  M('Back', 'template <class T>\nconst T& Deque<T>::Back() const', '    if (size == 0)\n        throw EmptyCollectionException();\n    return tail->prev->data;', 'return tail->data;'),
  M('IsEmpty', 'template <class T>\nbool Deque<T>::IsEmpty() const', '    return size == 0;', 'return false;'),
  M('GetSize', 'template <class T>\nsize_t Deque<T>::GetSize() const', '    return size;', 'return 0;'),
  M('Clear', 'template <class T>\nvoid Deque<T>::Clear()', '    DNode<T>* p = head->next;\n    while (p != tail) {\n        DNode<T>* nxt = p->next;\n        delete p;\n        p = nxt;\n    }\n    head->next = tail;\n    tail->prev = head;\n    size = 0;'),
  M('Reverse', 'template <class T>\nvoid Deque<T>::Reverse()', '    DNode<T>* p = head;\n    while (p != NULL) {          // swap prev/next everywhere, dummies included\n        DNode<T>* tmp = p->next;\n        p->next = p->prev;\n        p->prev = tmp;\n        p = tmp;\n    }\n    DNode<T>* t = head;\n    head = tail;\n    tail = t;'),
  M('RemoveAll', 'template <class T>\nsize_t Deque<T>::RemoveAll(const T& value)', '    size_t removed = 0;\n    DNode<T>* p = head->next;\n    while (p != tail) {\n        DNode<T>* nxt = p->next;\n        if (p->data == value) {\n            p->prev->next = p->next;\n            p->next->prev = p->prev;\n            delete p;\n            size--;\n            removed++;\n        }\n        p = nxt;\n    }\n    return removed;', 'return 0;'),
];
const DQ_G = [['Deque<T>: push/pop at both ends', ['dtor', 'PushFront', 'PushBack', 'PopFront', 'PopBack', 'Front', 'Back', 'IsEmpty', 'GetSize', 'Clear']], ['Deque<T>: copy constructor + operator=', ['copy', 'assign']], ['Deque<T>: Reverse + RemoveAll', ['Reverse', 'RemoveAll']]];
function dqFiles(todo) {
  const f = implFile(DQ_M, todo, '#ifndef DEQUE_IMPL_H\n#define DEQUE_IMPL_H\n\n#include "Deque.h"\n\n', hideFor(DQ_G, DQ_G.findIndex(g => g[1].includes(todo[0]))));
  f.starter += '\n#endif\n'; f.solution += '\n#endif\n';
  return [{ name: 'Deque_impl.h', starter: f.starter, solution: f.solution }, { name: 'Deque.h', locked: true, src: DQ_H }, { name: 'Exception.h', locked: true, src: HW_EXC }];
}
const DQ_EXC = ['EmptyCollectionException'];
FAM('impl-deque', 'Deque<T> — doubly linked, dummy head + tail', 'impl', 'Every insert sets 4 links, every removal 2. Dummies remove the empty/one-element special cases.');
IMPL({ id: 'impl-deque-core', fam: 'impl-deque', style: 'hw', title: 'Deque<T>: push/pop at both ends', files: dqFiles(['dtor', 'PushFront', 'PushBack', 'PopFront', 'PopBack', 'Front', 'Back', 'IsEmpty', 'GetSize', 'Clear']),
  desc: 'Implement the destructor, <code>PushFront</code>, <code>PushBack</code>, <code>PopFront</code>, <code>PopBack</code>, <code>Front</code>, <code>Back</code>, <code>IsEmpty</code>, <code>GetSize</code> and <code>Clear</code>. The constructor (which creates the dummies) is given. The given printer walks forwards with next <b>and</b> backwards with prev, so a missing prev update shows in the output.',
  hints: ['With dummies, "insert between X and Y" is the only insert you need: front = between head and head->next, back = between tail->prev and tail.', 'Insert: new node gets prev/next, then the two neighbours point to it. Remove: neighbours bypass the node in both directions, then delete. The destructor must also delete the two dummies.', 'DNode<T>* n = new DNode<T>(value, tail->prev, tail);\ntail->prev->next = ____;\ntail->prev = ____;\nsize++;'],
  tests: [
    T_('Deque 1: Destructor', ['!Deque<int>* d = new Deque<int>();', 'd->PushBack(1); d->PushFront(0);', 'cout << *d << endl;', '!delete d;'], DQ_EXC),
    T_('Deque 2: push both ends', ['!Deque<int> d;', 'd.PushBack(2); d.PushFront(1); d.PushBack(3); d.PushFront(0);', 'cout << d << endl;'], DQ_EXC),
    T_('Deque 3: pop both ends', ['!Deque<int> d;', 'd.PushBack(1); d.PushBack(2); d.PushBack(3);', 'cout << d.PopFront() << " " << d.PopBack() << endl;', 'cout << d << endl;', 'cout << d.PopBack() << endl;', 'cout << d << endl;', 'cout << d.PopFront() << endl;'], DQ_EXC),
    T_('Deque 4: Front/Back/IsEmpty/GetSize', ['!Deque<char> d;', 'cout << boolalpha << d.IsEmpty() << " " << d.GetSize() << endl;', "d.PushBack('x'); d.PushFront('w');", 'cout << d.Front() << d.Back() << " " << d.IsEmpty() << " " << d.GetSize() << endl;', '!Deque<char> e;', 'cout << e.Back() << endl;', 'cout << e.Front() << endl;', 'cout << e.PopFront() << endl;', 'cout << e.PopBack() << endl;'], DQ_EXC),
    T_('Deque 5: Clear and reuse', ['!Deque<int> d;', 'd.PushBack(1); d.PushBack(2);', 'd.Clear();', 'cout << d << endl;', 'd.PushFront(7);', 'cout << d << endl;'], DQ_EXC),
  ] });
IMPL({ id: 'impl-deque-rule3', fam: 'impl-deque', style: 'hw', title: 'Deque<T>: copy constructor + operator=', files: dqFiles(['copy', 'assign']),
  desc: 'Implement a deep <b>copy constructor</b> and <b>operator=</b>. The copy constructor must create its own dummies first.',
  hints: ['A copy constructor starts from nothing: build head, tail, link them, size = 0 — then append every element of other.', 'operator=: self-assignment check, Clear() (keeps the dummies), append every element, return *this.', 'for (DNode<T>* p = other.head->next; p != ____; p = p->next)\n    PushBack(p->data);'],
  tests: [
    T_('Deque 6: copy is deep', ['!Deque<int> a;', 'a.PushBack(1); a.PushBack(2);', '!Deque<int> b(a);', 'b.PushFront(0);', 'a.PopBack();', 'cout << a << endl;', 'cout << b << endl;'], DQ_EXC),
    T_('Deque 7: assignment', ['!Deque<int> a, b;', 'a.PushBack(1); a.PushBack(2);', 'b.PushBack(9);', 'b = a;', 'a.PushBack(3);', 'cout << a << endl;', 'cout << b << endl;', 'b = b;', 'cout << b << endl;'], DQ_EXC),
    T_('Deque 8: copy of empty', ['!Deque<int> e;', '!Deque<int> c(e);', 'c.PushBack(4);', 'cout << c << endl;', 'cout << e << endl;'], DQ_EXC),
  ] });
IMPL({ id: 'impl-deque-extra', fam: 'impl-deque', style: 'hw', title: 'Deque<T>: Reverse + RemoveAll', files: dqFiles(['Reverse', 'RemoveAll']),
  desc: 'Implement <code>Reverse()</code> (relink, no new nodes) and <code>RemoveAll(value)</code> (returns the count, keeps size right).',
  checks: { relink: true },
  hints: ['Reverse in a DLL = swap prev and next in every node (dummies included) and swap the head/tail members.', 'RemoveAll: walk from head->next to tail; save next before deleting; unlink in both directions; size--.', 'DNode<T>* tmp = p->next;\np->next = p->prev;\np->prev = tmp;\np = ____;'],
  tests: [
    T_('Deque 9: Reverse', ['!Deque<int> d;', 'd.PushBack(1); d.PushBack(2); d.PushBack(3);', 'd.Reverse();', 'cout << d << endl;', 'd.PushBack(4); d.PushFront(0);', 'cout << d << endl;'], DQ_EXC),
    T_('Deque 10: Reverse empty / one', ['!Deque<int> d;', 'd.Reverse();', 'cout << d << endl;', 'd.PushBack(5);', 'd.Reverse();', 'cout << d << endl;'], DQ_EXC),
    T_('Deque 11: RemoveAll', ['!Deque<int> d;', 'd.PushBack(1); d.PushBack(2); d.PushBack(1); d.PushBack(1);', 'cout << d.RemoveAll(1) << endl;', 'cout << d << endl;', 'cout << d.RemoveAll(2) << endl;', 'cout << d << endl;'], DQ_EXC),
  ] });

// ============================================================
//  CircularList<T>: only a tail pointer, tail->next is the front
// ============================================================
const CL_H = C`#ifndef CIRCULAR_LIST_H
#define CIRCULAR_LIST_H

#include <iostream>
#include "Exception.h"

template <class T>
struct CNode {
    T data;
    CNode<T>* next;
    CNode(const T& d, CNode<T>* n = NULL) : data(d), next(n) {}
};

// Singly linked RING. Only 'tail' is stored; the front is tail->next.
// empty: tail == NULL      one node: tail->next == tail
template <class T>
class CircularList {
private:
    CNode<T>* tail;
    size_t size;

public:
    CircularList();
    ~CircularList();
    void InsertFront(const T& value);
    void InsertBack(const T& value);
    T RemoveFront();              // throws EmptyCollectionException
    T RemoveBack();               // throws EmptyCollectionException  (O(n))
    const T& Front() const;       // throws EmptyCollectionException
    const T& Back() const;        // throws EmptyCollectionException
    bool IsEmpty() const;
    size_t GetSize() const;
    void Rotate(size_t k);        // move the front element to the back, k times
    T Josephus(size_t k);         // see the question text

    template <class U>
    friend std::ostream& operator<<(std::ostream& os, const CircularList<U>& c);
};

// GIVEN — walks the ring once from the front; reports a broken ring
template <class T>
std::ostream& operator<<(std::ostream& os, const CircularList<T>& c) {
    os << "(";
    if (c.tail != NULL) {
        CNode<T>* p = c.tail->next;
        size_t guard = 0;
        while (true) {
            os << p->data;
            if (p == c.tail) break;
            os << " ";
            p = p->next;
            if (p == NULL || ++guard > 50) { os << " ...RING BROKEN"; break; }
        }
    }
    os << ") size=" << c.size;
    return os;
}

#include "CircularList_impl.h"
#endif
`;
const CL_M = [
  M('ctor', 'template <class T>\nCircularList<T>::CircularList()', '    tail = NULL;\n    size = 0;'),
  M('dtor', 'template <class T>\nCircularList<T>::~CircularList()', '    while (tail != NULL)\n        RemoveFront();'),
  M('InsertFront', 'template <class T>\nvoid CircularList<T>::InsertFront(const T& value)', '    if (tail == NULL) {\n        tail = new CNode<T>(value);\n        tail->next = tail;          // a one-node ring points to itself\n    } else\n        tail->next = new CNode<T>(value, tail->next);\n    size++;'),
  M('InsertBack', 'template <class T>\nvoid CircularList<T>::InsertBack(const T& value)', '    InsertFront(value);   // new node sits between tail and the old front...\n    tail = tail->next;    // ...so making it the tail puts it at the back'),
  M('RemoveFront', 'template <class T>\nT CircularList<T>::RemoveFront()', '    if (tail == NULL)\n        throw EmptyCollectionException();\n    CNode<T>* front = tail->next;\n    T value = front->data;\n    if (front == tail)\n        tail = NULL;\n    else\n        tail->next = front->next;\n    delete front;\n    size--;\n    return value;', 'return T();'),
  M('RemoveBack', 'template <class T>\nT CircularList<T>::RemoveBack()', '    if (tail == NULL)\n        throw EmptyCollectionException();\n    T value = tail->data;\n    if (tail->next == tail) {\n        delete tail;\n        tail = NULL;\n    } else {\n        CNode<T>* p = tail->next;\n        while (p->next != tail)        // node before the tail\n            p = p->next;\n        p->next = tail->next;\n        delete tail;\n        tail = p;\n    }\n    size--;\n    return value;', 'return T();'),
  M('Front', 'template <class T>\nconst T& CircularList<T>::Front() const', '    if (tail == NULL)\n        throw EmptyCollectionException();\n    return tail->next->data;', 'return tail->data;'),
  M('Back', 'template <class T>\nconst T& CircularList<T>::Back() const', '    if (tail == NULL)\n        throw EmptyCollectionException();\n    return tail->data;', 'return tail->data;'),
  M('IsEmpty', 'template <class T>\nbool CircularList<T>::IsEmpty() const', '    return tail == NULL;', 'return false;'),
  M('GetSize', 'template <class T>\nsize_t CircularList<T>::GetSize() const', '    return size;', 'return 0;'),
  M('Rotate', 'template <class T>\nvoid CircularList<T>::Rotate(size_t k)', '    if (tail == NULL) return;\n    for (size_t i = 0; i < k; i++)\n        tail = tail->next;       // no relinking needed in a ring'),
  M('Josephus', 'template <class T>\nT CircularList<T>::Josephus(size_t k)', '    if (tail == NULL)\n        throw EmptyCollectionException();\n    CNode<T>* prev = tail;              // node before the current one\n    while (prev->next != prev) {\n        for (size_t i = 1; i < k; i++)  // count k-1 survivors\n            prev = prev->next;\n        CNode<T>* victim = prev->next;\n        std::cout << victim->data << " ";\n        prev->next = victim->next;\n        if (victim == tail) tail = prev;\n        delete victim;\n        size--;\n    }\n    std::cout << std::endl;\n    tail = prev;\n    return prev->data;', 'return T();'),
];
const CL_G = [['CircularList<T>: insert / remove front & back', ['dtor', 'InsertFront', 'InsertBack', 'RemoveFront', 'Front', 'Back', 'IsEmpty', 'GetSize']], ['CircularList<T>: RemoveBack + Rotate', ['RemoveBack', 'Rotate']], ['CircularList<T>: Josephus(k)', ['Josephus']]];
function clFiles(todo) {
  const f = implFile(CL_M, todo, '#ifndef CIRCULAR_LIST_IMPL_H\n#define CIRCULAR_LIST_IMPL_H\n\n#include "CircularList.h"\n\n', hideFor(CL_G, CL_G.findIndex(g => g[1].includes(todo[0]))));
  f.starter += '\n#endif\n'; f.solution += '\n#endif\n';
  return [{ name: 'CircularList_impl.h', starter: f.starter, solution: f.solution }, { name: 'CircularList.h', locked: true, src: CL_H }, { name: 'Exception.h', locked: true, src: HW_EXC }];
}
const CL_EXC = ['EmptyCollectionException'];
FAM('impl-circ', 'CircularList<T> — one tail pointer', 'impl', 'A ring: front is tail->next, a single node points to itself. Moving tail rotates for free.');
IMPL({ id: 'impl-circ-core', fam: 'impl-circ', style: 'hw', title: 'CircularList<T>: insert / remove front & back', files: clFiles(['dtor', 'InsertFront', 'InsertBack', 'RemoveFront', 'Front', 'Back', 'IsEmpty', 'GetSize']),
  desc: 'Implement the destructor, <code>InsertFront</code>, <code>InsertBack</code>, <code>RemoveFront</code>, <code>Front</code>, <code>Back</code>, <code>IsEmpty</code>, <code>GetSize</code>. Only <code>tail</code> is stored; the front is <code>tail-&gt;next</code>. Hint: InsertBack is InsertFront plus one pointer move.',
  hints: ['Draw the ring with one, two and three nodes. A single node\'s next is itself.', 'InsertFront into an empty ring: create the node, point it to itself, make it tail. Otherwise link it between tail and tail->next. InsertBack = InsertFront then tail = tail->next. RemoveFront: if front == tail the ring becomes empty.', 'CNode<T>* front = tail->next;\nT value = front->data;\nif (front == tail) tail = ____;\nelse tail->next = ____;\ndelete front; size--;'],
  tests: [
    T_('Circular 1: Destructor', ['!CircularList<int>* c = new CircularList<int>();', 'c->InsertBack(1); c->InsertBack(2); c->InsertFront(0);', 'cout << *c << endl;', '!delete c;'], CL_EXC),
    T_('Circular 2: inserts', ['!CircularList<int> c;', 'c.InsertFront(2);', 'cout << c << endl;', 'c.InsertBack(3); c.InsertFront(1);', 'cout << c << endl;', 'cout << c.Front() << " " << c.Back() << endl;', '!CircularList<int> e;', 'cout << e.Front() << endl;', 'cout << e.Back() << endl;'], CL_EXC),
    T_('Circular 3: RemoveFront to empty', ['!CircularList<int> c;', 'c.InsertBack(1); c.InsertBack(2);', 'cout << c.RemoveFront() << endl;', 'cout << c << endl;', 'cout << c.RemoveFront() << endl;', 'cout << boolalpha << c.IsEmpty() << " " << c.GetSize() << endl;', 'cout << c.RemoveFront() << endl;'], CL_EXC),
  ] });
IMPL({ id: 'impl-circ-rotate', fam: 'impl-circ', style: 'hw', title: 'CircularList<T>: RemoveBack + Rotate', files: clFiles(['RemoveBack', 'Rotate']),
  desc: '<code>RemoveBack</code>: a singly linked ring has no prev, so find the node before the tail (O(n)). <code>Rotate(k)</code>: move the front to the back k times — in a ring this needs no relinking at all.',
  hints: ['Rotate: the ring itself never changes, only which node is called tail.', 'RemoveBack: single node → empty. Otherwise walk from the front until p->next == tail, then bypass the tail and make p the new tail.', 'p->next = tail->next;\ndelete tail;\ntail = ____;'],
  tests: [
    T_('Circular 4: Rotate', ['!CircularList<int> c;', 'c.InsertBack(1); c.InsertBack(2); c.InsertBack(3); c.InsertBack(4);', 'c.Rotate(1);', 'cout << c << endl;', 'c.Rotate(6);', 'cout << c << endl;', '!CircularList<int> e;', 'e.Rotate(3);', 'cout << e << endl;'], CL_EXC),
    T_('Circular 5: RemoveBack', ['!CircularList<int> c;', 'c.InsertBack(1); c.InsertBack(2); c.InsertBack(3);', 'cout << c.RemoveBack() << endl;', 'cout << c << endl;', 'cout << c.RemoveBack() << c.RemoveBack() << endl;', 'cout << c << endl;', 'cout << c.RemoveBack() << endl;'], CL_EXC),
  ] });
IMPL({ id: 'impl-circ-josephus', fam: 'impl-circ', style: 'hw', type: 'app', title: 'CircularList<T>: Josephus(k)', files: clFiles(['Josephus']),
  desc: 'People stand in the ring in list order. Starting from the front, count k people; the k-th is removed (print its value followed by a space). Continue counting from the next person. When one remains, print a newline, leave that single node in the list (as both front and tail) and return its value. Throw <code>EmptyCollectionException</code> on an empty list.<br>1..7, k=3 prints <code>3 6 2 7 5 1</code> and returns 4.',
  hints: ['To delete from a singly linked ring you need the node BEFORE the victim, so walk with prev.', 'Start with prev = tail (the node before the front). Each round: advance prev k-1 times, victim = prev->next, print, bypass, delete. If the victim was the tail, update tail. Stop when prev->next == prev.', 'for (size_t i = 1; i < k; i++) prev = prev->next;\nCNode<T>* victim = prev->next;\ncout << victim->data << " ";\nprev->next = ____;\nif (victim == tail) tail = prev;\ndelete victim;'],
  tests: [
    T_('Circular 6: Josephus n=7, k=3', ['!CircularList<int> c;', '!for (int i = 1; i <= 7; i++) c.InsertBack(i);', 'cout << "survivor: " << c.Josephus(3) << endl;', 'cout << c << endl;'], CL_EXC),
    T_('Circular 7: Josephus k=1', ['!CircularList<int> c;', '!for (int i = 1; i <= 4; i++) c.InsertBack(i);', 'cout << "survivor: " << c.Josephus(1) << endl;', 'cout << c << endl;'], CL_EXC),
    T_('Circular 8: Josephus single / empty', ['!CircularList<int> c;', 'c.InsertBack(9);', 'cout << "survivor: " << c.Josephus(5) << endl;', '!CircularList<int> e;', 'cout << e.Josephus(2) << endl;'], CL_EXC),
  ] });

// ============================================================
//  Array-based stacks
// ============================================================
const AS_H = C`#ifndef ARRAY_STACK_H
#define ARRAY_STACK_H

#include <iostream>
#include "StackException.h"
using namespace std;

// Dynamic-array stack. items[0] is the bottom, items[top] is the top.
template <class T>
class ArrayStack {
public:
    ArrayStack(int initialCapacity = 4);
    ArrayStack(const ArrayStack& rhs);
    ArrayStack& operator=(const ArrayStack& rhs);
    ~ArrayStack();

    bool isEmpty() const;
    bool isFull() const;
    int size() const;
    void push(const T& newValue);   // throws StackException("full") when full
    T pop();                       // throws StackException("empty")
    T peek() const;                // throws StackException("empty")

    void print() const {           // GIVEN
        cout << "[";
        for (int i = 0; i <= top; i++) cout << items[i] << (i < top ? " " : "");
        cout << "] cap=" << capacity << endl;
    }

private:
    T* items;
    int capacity;
    int top;                       // index of the top element, -1 when empty
};

#include "ArrayStack_impl.h"
#endif
`;
const AS_M = [
  M('ctor', 'template <class T>\nArrayStack<T>::ArrayStack(int initialCapacity)', '    capacity = initialCapacity;\n    items = new T[capacity];\n    top = -1;'),
  M('copy', 'template <class T>\nArrayStack<T>::ArrayStack(const ArrayStack& rhs)', '    capacity = rhs.capacity;\n    top = rhs.top;\n    items = new T[capacity];\n    for (int i = 0; i <= top; i++)\n        items[i] = rhs.items[i];'),
  M('assign', 'template <class T>\nArrayStack<T>& ArrayStack<T>::operator=(const ArrayStack& rhs)', '    if (this != &rhs) {\n        delete[] items;\n        capacity = rhs.capacity;\n        top = rhs.top;\n        items = new T[capacity];\n        for (int i = 0; i <= top; i++)\n            items[i] = rhs.items[i];\n    }\n    return *this;', 'return *this;'),
  M('dtor', 'template <class T>\nArrayStack<T>::~ArrayStack()', '    delete[] items;'),
  M('isEmpty', 'template <class T>\nbool ArrayStack<T>::isEmpty() const', '    return top < 0;', 'return false;'),
  M('isFull', 'template <class T>\nbool ArrayStack<T>::isFull() const', '    return top == capacity - 1;', 'return false;'),
  M('size', 'template <class T>\nint ArrayStack<T>::size() const', '    return top + 1;', 'return 0;'),
  M('push', 'template <class T>\nvoid ArrayStack<T>::push(const T& newValue)', '    if (isFull())\n        throw StackException("full");\n    items[++top] = newValue;'),
  M('pop', 'template <class T>\nT ArrayStack<T>::pop()', '    if (isEmpty())\n        throw StackException("empty");\n    return items[top--];', 'return T();'),
  M('peek', 'template <class T>\nT ArrayStack<T>::peek() const', '    if (isEmpty())\n        throw StackException("empty");\n    return items[top];', 'return T();'),
];
// resizing variant: push grows, pop shrinks
const AS_M_RESIZE = AS_M.map(m => m).filter(m => m.key !== 'push' && m.key !== 'pop').concat([
  M('resize', 'template <class T>\nvoid resizeArray(T*& items, int count, int& capacity, int newCapacity)', '    T* bigger = new T[newCapacity];\n    for (int i = 0; i < count; i++)\n        bigger[i] = items[i];\n    delete[] items;\n    items = bigger;\n    capacity = newCapacity;'),
  M('push', 'template <class T>\nvoid ArrayStack<T>::push(const T& newValue)', '    if (isFull())\n        resizeArray(items, top + 1, capacity, 2 * capacity);   // double\n    items[++top] = newValue;'),
  M('pop', 'template <class T>\nT ArrayStack<T>::pop()', '    if (isEmpty())\n        throw StackException("empty");\n    T item = items[top--];\n    if (capacity > 4 && size() == capacity / 4)\n        resizeArray(items, top + 1, capacity, capacity / 2);   // halve\n    return item;', 'return T();'),
]);
const AS_HIDE = { copy: 'ArrayStack<T>: rule of three', assign: 'ArrayStack<T>: rule of three' };
function asFiles(methods, todo) {
  const f = implFile(methods, todo, '#ifndef ARRAY_STACK_IMPL_H\n#define ARRAY_STACK_IMPL_H\n\n#include "ArrayStack.h"\n\n', todo.includes('copy') ? {} : AS_HIDE);
  f.starter += '\n#endif\n'; f.solution += '\n#endif\n';
  return [{ name: 'ArrayStack_impl.h', starter: f.starter, solution: f.solution }, { name: 'ArrayStack.h', locked: true, src: AS_H }, { name: 'StackException.h', locked: true, src: HANDOUT_EXC }];
}
const SX = ['StackException'];
FAM('impl-array', 'Array-based stacks and queues', 'impl', 'Indices instead of pointers: top / front / back, modulo arithmetic, resizing, rule of three for the dynamic array.');
IMPL({ id: 'impl-astack-core', fam: 'impl-array', style: 'lab', title: 'ArrayStack<T>: push / pop / peek', files: asFiles(AS_M, ['isEmpty', 'isFull', 'size', 'push', 'pop', 'peek', 'dtor']),
  desc: 'Implement the destructor, <code>isEmpty</code>, <code>isFull</code>, <code>size</code>, <code>push</code>, <code>pop</code>, <code>peek</code>. <code>top</code> is the index of the top element (-1 when empty). Throw <code>StackException("full")</code> / <code>StackException("empty")</code> <b>before</b> changing anything.',
  hints: ['top is an index: empty ⇔ top == -1, full ⇔ top == capacity-1, size = top+1.', 'push: check full, then items[++top] = x (advance THEN write). pop: check empty, then return items[top--] (read THEN move back).', 'if (isFull()) throw StackException("full");\nitems[____] = newValue;'],
  tests: [
    T_('ArrayStack 1: push/pop/peek', ['!ArrayStack<int> s(4);', 's.push(1); s.push(2); s.push(3);', 's.print();', 'cout << s.pop() << " " << s.peek() << " " << s.size() << endl;', 's.print();'], SX),
    T_('ArrayStack 2: full and empty', ['!ArrayStack<int> s(2);', 's.push(1); s.push(2);', 'cout << boolalpha << s.isFull() << endl;', 's.push(3);', 's.print();', 'cout << s.pop() << s.pop() << endl;', 'cout << s.isEmpty() << endl;', 'cout << s.pop() << endl;', 'cout << s.peek() << endl;'], SX),
  ] });
IMPL({ id: 'impl-astack-rule3', fam: 'impl-array', style: 'lab', title: 'ArrayStack<T>: rule of three', files: asFiles(AS_M, ['copy', 'assign']),
  desc: 'The stack owns a dynamic array (the destructor <code>delete[] items;</code> is given). Write the deep <b>copy constructor</b> and <b>operator=</b> (self-assignment safe, no leak of the old array).',
  hints: ['Rule of three: whoever owns memory from new[] must define all three.', 'Copy: allocate a NEW array of rhs.capacity and copy items[0..top]. operator=: if (this != &rhs) { delete[] old; allocate; copy } return *this.', 'delete[] items;\ncapacity = rhs.capacity;\ntop = rhs.top;\nitems = new T[____];\nfor (int i = 0; i <= top; i++) items[i] = ____;'],
  tests: [
    T_('ArrayStack 3: destructor', ['!ArrayStack<int>* s = new ArrayStack<int>(3);', 's->push(5);', '!delete s;', 'cout << "ok" << endl;'], SX),
    T_('ArrayStack 4: deep copy', ['!ArrayStack<int> a(4);', 'a.push(1); a.push(2);', '!ArrayStack<int> b(a);', 'b.push(3);', 'a.pop();', 'a.print();', 'b.print();'], SX),
    T_('ArrayStack 5: assignment', ['!ArrayStack<int> a(4), b(2);', 'a.push(1); a.push(2);', 'b.push(9);', 'b = a;', 'a.push(7);', 'a.print();', 'b.print();', 'b = b;', 'b.print();'], SX),
  ] });
IMPL({ id: 'impl-astack-resize', fam: 'impl-array', style: 'lab', title: 'ArrayStack<T>: growing and shrinking', files: asFiles(AS_M_RESIZE, ['resize', 'push', 'pop']),
  desc: 'Make the stack unbounded: write the helper <code>resizeArray</code>, then <code>push</code> doubles the capacity when full and <code>pop</code> halves it when the size drops to a quarter of the capacity (but never below 4).',
  hints: ['Doubling makes push O(1) amortised; shrinking at 1/4 (not 1/2) avoids thrashing.', 'resizeArray: new array, copy the first count elements, delete[] the old one, update the pointer (passed by reference) and the capacity.', 'T* bigger = new T[newCapacity];\nfor (int i = 0; i < count; i++) bigger[i] = items[i];\ndelete[] ____;\nitems = ____;\ncapacity = newCapacity;'],
  tests: [
    T_('ArrayStack 6: grows', ['!ArrayStack<int> s(4);', '!for (int i = 1; i <= 9; i++) s.push(i);', 's.print();'], SX),
    T_('ArrayStack 7: shrinks', ['!ArrayStack<int> s(4);', '!for (int i = 1; i <= 16; i++) s.push(i);', 's.print();', '!for (int i = 0; i < 12; i++) s.pop();', 's.print();', '!for (int i = 0; i < 3; i++) s.pop();', 's.print();', 'cout << s.pop() << endl;', 'cout << s.pop() << endl;'], SX),
  ] });
const TS_H = C`#ifndef TWO_STACKS_H
#define TWO_STACKS_H
#include <iostream>
#include "StackException.h"
using namespace std;

// Two stacks sharing ONE array of capacity cap.
// stack 1 grows from index 0 upwards, stack 2 grows from cap-1 downwards.
// The array is full only when top1 + 1 == top2.
class TwoStacks {
public:
    TwoStacks(int cap);
    ~TwoStacks();
    void push1(int x);       // throws StackException("full")
    void push2(int x);       // throws StackException("full")
    int pop1();              // throws StackException("empty")
    int pop2();              // throws StackException("empty")
    void print() const {     // GIVEN
        cout << "s1:";
        for (int i = 0; i <= top1; i++) cout << " " << items[i];
        cout << " | s2:";
        for (int i = cap - 1; i >= top2; i--) cout << " " << items[i];
        cout << endl;
    }
private:
    int* items;
    int cap;
    int top1;                // -1 when stack 1 is empty
    int top2;                // cap when stack 2 is empty
};
#endif
`;
IMPL({ id: 'impl-twoStacks', fam: 'impl-array', style: 'lab', title: 'TwoStacks: two stacks in one array', files: [{ name: 'TwoStacks.cpp', starter: '#include "TwoStacks.h"\n\nTwoStacks::TwoStacks(int cap) : items(new int[cap]), cap(cap), top1(-1), top2(cap) {}\n\nTwoStacks::~TwoStacks() {\n    delete[] items;\n}\n\nvoid TwoStacks::push1(int x) {\n    // TODO\n}\n\nvoid TwoStacks::push2(int x) {\n    // TODO\n}\n\nint TwoStacks::pop1() {\n    // TODO\n    return 0;\n}\n\nint TwoStacks::pop2() {\n    // TODO\n    return 0;\n}\n',
    solution: '#include "TwoStacks.h"\n\nTwoStacks::TwoStacks(int cap) : items(new int[cap]), cap(cap), top1(-1), top2(cap) {}\n\nTwoStacks::~TwoStacks() {\n    delete[] items;\n}\n\nvoid TwoStacks::push1(int x) {\n    if (top1 + 1 == top2)\n        throw StackException("full");\n    items[++top1] = x;\n}\n\nvoid TwoStacks::push2(int x) {\n    if (top1 + 1 == top2)\n        throw StackException("full");\n    items[--top2] = x;\n}\n\nint TwoStacks::pop1() {\n    if (top1 < 0)\n        throw StackException("empty");\n    return items[top1--];\n}\n\nint TwoStacks::pop2() {\n    if (top2 == cap)\n        throw StackException("empty");\n    return items[top2++];\n}\n' },
    { name: 'TwoStacks.h', locked: true, src: TS_H }, { name: 'StackException.h', locked: true, src: HANDOUT_EXC }],
  desc: 'Implement two stacks in one array: stack 1 grows up from index 0, stack 2 grows down from the last index. Neither stack is full until the two tops meet.',
  hints: ['Mirror image: stack 2 uses --top2 to push and top2++ to pop.', 'Full test for both pushes: top1 + 1 == top2. Empty: top1 == -1 / top2 == cap.', 'void TwoStacks::push2(int x) {\n    if (top1 + 1 == top2) throw StackException("full");\n    items[____] = x;\n}'],
  tests: [
    T_('TwoStacks 1: both directions', ['!TwoStacks t(5);', 't.push1(1); t.push1(2); t.push2(9); t.push2(8);', 't.print();', 'cout << t.pop1() << " " << t.pop2() << endl;', 't.print();'], SX),
    T_('TwoStacks 2: full when tops meet', ['!TwoStacks t(3);', 't.push1(1); t.push2(2); t.push2(3);', 't.print();', 't.push1(4);', 't.push2(5);', 'cout << t.pop2() << t.pop2() << endl;', 't.push1(4);', 't.print();'], SX),
    T_('TwoStacks 3: empty', ['!TwoStacks t(3);', 'cout << t.pop1() << endl;', 'cout << t.pop2() << endl;'], SX),
  ] });

// ---------- array queues ----------
const AQ_H = C`#ifndef ARRAY_QUEUE_H
#define ARRAY_QUEUE_H
#include <iostream>
#include "StackException.h"   // also defines QueueException
using namespace std;

const int MAX_QUEUE = 4;      // small on purpose: the wrap-around is tested

// Circular array queue WITH A COUNTER
template <class T>
class Queue {
public:
    Queue() : front(0), back(MAX_QUEUE - 1), count(0) {}
    bool isEmpty() const { return count == 0; }
    void enqueue(const T& newValue);   // full: throw QueueException("full") and change NOTHING
    T dequeue();                      // empty: throw QueueException("empty")
    T peek() const { if (isEmpty()) throw QueueException("empty"); return items[front]; }
    void dump() const {               // GIVEN: raw array + indices
        cout << "items:";
        for (int i = 0; i < MAX_QUEUE; i++) { if (count > 0 && inUse(i)) cout << " " << items[i]; else cout << " _"; }
        cout << "  front=" << front << " back=" << back << " count=" << count << endl;
    }
private:
    bool inUse(int i) const { return (i - front + MAX_QUEUE) % MAX_QUEUE < count; }
    T items[MAX_QUEUE];
    int front;
    int back;
    int count;
};
#include "Queue_impl.h"
#endif
`;
const QX = ['QueueException'];
IMPL({ id: 'impl-aqueue-count', fam: 'impl-array', style: 'lab', title: 'Circular array queue (with count)', files: [
    { name: 'Queue_impl.h', starter: 'template <class T>\nvoid Queue<T>::enqueue(const T& newValue) {\n    // TODO\n}\n\ntemplate <class T>\nT Queue<T>::dequeue() {\n    // TODO\n    return T();\n}\n',
      solution: 'template <class T>\nvoid Queue<T>::enqueue(const T& newValue) {\n    if (count == MAX_QUEUE)\n        throw QueueException("full");\n    back = (back + 1) % MAX_QUEUE;     // advance first\n    items[back] = newValue;             // then write\n    ++count;\n}\n\ntemplate <class T>\nT Queue<T>::dequeue() {\n    if (isEmpty())\n        throw QueueException("empty");\n    T item = items[front];             // read first\n    front = (front + 1) % MAX_QUEUE;   // then advance\n    --count;\n    return item;\n}\n' },
    { name: 'Queue.h', locked: true, src: AQ_H }, { name: 'StackException.h', locked: true, src: HANDOUT_EXC }],
  desc: 'Implement <code>enqueue</code> and <code>dequeue</code> with this convention: <code>back</code> is the index of the last element (starts at MAX_QUEUE-1), enqueue advances back THEN writes, dequeue reads THEN advances front, all modulo MAX_QUEUE. The full check must come first.',
  hints: ['front = index of the first element, back = index of the last element; count distinguishes full from empty.', 'If you write before checking "full", the new value overwrites the front element even though you throw.', 'if (count == MAX_QUEUE) throw QueueException("full");\nback = (back + 1) % ____;\nitems[back] = newValue;\n++count;'],
  tests: [
    T_('Queue 1: FIFO with wrap-around', ['!Queue<int> q;', 'q.enqueue(1); q.enqueue(2); q.enqueue(3);', 'cout << q.dequeue() << q.dequeue() << endl;', 'q.enqueue(4); q.enqueue(5); q.enqueue(6);', 'q.dump();', 'cout << q.dequeue() << q.dequeue() << q.dequeue() << q.dequeue() << endl;', 'q.dump();'], QX),
    T_('Queue 2: full leaves the queue intact', ['!Queue<int> q;', 'q.enqueue(1); q.enqueue(2); q.enqueue(3); q.enqueue(4);', 'q.enqueue(5);', 'q.dump();', 'cout << q.dequeue() << " " << q.peek() << endl;'], QX),
    T_('Queue 3: empty', ['!Queue<int> q;', 'cout << q.dequeue() << endl;', 'q.enqueue(7);', 'cout << q.dequeue() << endl;', 'cout << q.dequeue() << endl;'], QX),
  ] });
const AQ2_H = C`#ifndef SLOT_QUEUE_H
#define SLOT_QUEUE_H
#include <iostream>
#include "StackException.h"   // also defines QueueException
using namespace std;

const int MAX_QUEUE = 4;      // capacity; the array has MAX_QUEUE + 1 slots

// "One spare slot" variant: NO counter.
// front = index of the slot BEFORE the first element; back = index of the last element.
// empty  <=>  front == back           full  <=>  (back + 1) % (MAX_QUEUE + 1) == front
template <class T>
class SlotQueue {
public:
    SlotQueue() : front(0), back(0) {}
    bool isEmpty() const;
    bool isFull() const;
    void enqueue(const T& newValue);   // full: throw QueueException("full")
    T dequeue();                      // empty: throw QueueException("empty")
    void dump() const {               // GIVEN
        cout << "[";
        for (int i = (front + 1) % (MAX_QUEUE + 1), k = 0; !isEmpty() && k < MAX_QUEUE; i = (i + 1) % (MAX_QUEUE + 1), k++) {
            cout << items[i];
            if (i == back) break;
            cout << " ";
        }
        cout << "]  front=" << front << " back=" << back << endl;
    }
private:
    T items[MAX_QUEUE + 1];
    int front;
    int back;
};
#include "SlotQueue_impl.h"
#endif
`;
IMPL({ id: 'impl-aqueue-slot', fam: 'impl-array', style: 'lab', title: 'Circular queue without a counter (one empty slot)', files: [
    { name: 'SlotQueue_impl.h', starter: 'template <class T>\nbool SlotQueue<T>::isEmpty() const {\n    // TODO\n    return true;\n}\n\ntemplate <class T>\nbool SlotQueue<T>::isFull() const {\n    // TODO\n    return false;\n}\n\ntemplate <class T>\nvoid SlotQueue<T>::enqueue(const T& newValue) {\n    // TODO\n}\n\ntemplate <class T>\nT SlotQueue<T>::dequeue() {\n    // TODO\n    return T();\n}\n',
      solution: 'template <class T>\nbool SlotQueue<T>::isEmpty() const {\n    return front == back;\n}\n\ntemplate <class T>\nbool SlotQueue<T>::isFull() const {\n    return (back + 1) % (MAX_QUEUE + 1) == front;\n}\n\ntemplate <class T>\nvoid SlotQueue<T>::enqueue(const T& newValue) {\n    if (isFull())\n        throw QueueException("full");\n    back = (back + 1) % (MAX_QUEUE + 1);\n    items[back] = newValue;\n}\n\ntemplate <class T>\nT SlotQueue<T>::dequeue() {\n    if (isEmpty())\n        throw QueueException("empty");\n    front = (front + 1) % (MAX_QUEUE + 1);   // front moves onto the first element...\n    return items[front];                     // ...which becomes the new empty slot\n}\n' },
    { name: 'SlotQueue.h', locked: true, src: AQ2_H }, { name: 'StackException.h', locked: true, src: HANDOUT_EXC }],
  desc: 'The counter-free variant: allocate MAX_QUEUE+1 slots and always leave one unused, so <code>front</code> and <code>back</code> alone distinguish empty from full. Here <code>front</code> is the slot <b>before</b> the first element.',
  hints: ['All arithmetic is modulo MAX_QUEUE + 1 (the array size), not MAX_QUEUE.', 'Empty: front == back. Full: advancing back would land on front. Dequeue: advance front first; the element now under front is returned.', 'front = (front + 1) % (MAX_QUEUE + 1);\nreturn items[____];'],
  tests: [
    T_('SlotQueue 1: FIFO and wrap', ['!SlotQueue<int> q;', 'q.enqueue(1); q.enqueue(2); q.enqueue(3);', 'cout << q.dequeue() << q.dequeue() << endl;', 'q.enqueue(4); q.enqueue(5); q.enqueue(6);', 'q.dump();', 'cout << q.dequeue() << q.dequeue() << q.dequeue() << q.dequeue() << endl;', 'q.dump();'], QX),
    T_('SlotQueue 2: full / empty', ['!SlotQueue<int> q;', 'cout << boolalpha << q.isEmpty() << q.isFull() << endl;', 'q.enqueue(1); q.enqueue(2); q.enqueue(3); q.enqueue(4);', 'cout << q.isEmpty() << q.isFull() << endl;', 'q.enqueue(5);', 'q.dump();', 'cout << q.dequeue() << endl;', '!SlotQueue<int> e;', 'cout << e.dequeue() << endl;'], QX),
  ] });
const RQ_H = C`#ifndef RESIZING_QUEUE_H
#define RESIZING_QUEUE_H
#include <iostream>
#include "StackException.h"   // also defines QueueException
using namespace std;

// Unbounded circular queue on a dynamic array.
// front = index of the first element; count = number of elements.
template <class T>
class ResizingQueue {
public:
    ResizingQueue() : items(new T[2]), capacity(2), front(0), count(0) {}
    ~ResizingQueue() { delete[] items; }
    void enqueue(const T& newValue);   // when full, DOUBLE the capacity first
    T dequeue();                      // empty: throw QueueException("empty")
    void dump() const {               // GIVEN: raw array view
        cout << "cap=" << capacity << " front=" << front << " [";
        for (int i = 0; i < count; i++) cout << (i ? " " : "") << items[(front + i) % capacity];
        cout << "]" << endl;
    }
private:
    T* items;
    int capacity;
    int front;
    int count;
};
#include "ResizingQueue_impl.h"
#endif
`;
IMPL({ id: 'impl-aqueue-resize', fam: 'impl-array', style: 'lab', title: 'Resizing circular queue', files: [
    { name: 'ResizingQueue_impl.h', starter: 'template <class T>\nvoid ResizingQueue<T>::enqueue(const T& newValue) {\n    // TODO\n}\n\ntemplate <class T>\nT ResizingQueue<T>::dequeue() {\n    // TODO\n    return T();\n}\n',
      solution: 'template <class T>\nvoid ResizingQueue<T>::enqueue(const T& newValue) {\n    if (count == capacity) {\n        T* bigger = new T[2 * capacity];\n        for (int i = 0; i < count; i++)\n            bigger[i] = items[(front + i) % capacity];   // unroll the ring\n        delete[] items;\n        items = bigger;\n        capacity *= 2;\n        front = 0;\n    }\n    items[(front + count) % capacity] = newValue;\n    count++;\n}\n\ntemplate <class T>\nT ResizingQueue<T>::dequeue() {\n    if (count == 0)\n        throw QueueException("empty");\n    T item = items[front];\n    front = (front + 1) % capacity;\n    count--;\n    return item;\n}\n' },
    { name: 'ResizingQueue.h', locked: true, src: RQ_H }, { name: 'StackException.h', locked: true, src: HANDOUT_EXC }],
  desc: 'When the array is full, allocate twice the capacity and copy the elements <b>in queue order</b> starting at index 0 (a plain array copy breaks when the queue has wrapped around). The back position is <code>(front + count) % capacity</code>.',
  hints: ['After wrap-around the queue\'s first element is not at index 0. Copy element i of the queue from items[(front + i) % capacity].', 'After resizing: front = 0, capacity doubled, old array deleted with delete[]. Then insert at (front + count) % capacity.', 'for (int i = 0; i < count; i++)\n    bigger[i] = items[____];\ndelete[] items; items = bigger; capacity *= 2; front = 0;'],
  tests: [
    T_('ResizingQueue 1: grow after wrap', ['!ResizingQueue<int> q;', 'q.enqueue(1); q.enqueue(2);', 'cout << q.dequeue() << endl;', 'q.enqueue(3);', 'q.dump();', 'q.enqueue(4);', 'q.dump();', 'q.enqueue(5); q.enqueue(6);', 'q.dump();', 'cout << q.dequeue() << q.dequeue() << q.dequeue() << q.dequeue() << q.dequeue() << endl;'], QX),
    T_('ResizingQueue 2: many', ['!ResizingQueue<int> q;', '!for (int i = 0; i < 10; i++) q.enqueue(i);', '!for (int i = 0; i < 7; i++) q.dequeue();', '!for (int i = 10; i < 16; i++) q.enqueue(i);', 'q.dump();', 'cout << q.dequeue() << endl;'], QX),
    T_('ResizingQueue 3: empty', ['!ResizingQueue<int> q;', 'cout << q.dequeue() << endl;'], QX),
  ] });

// ============================================================
//  Linked stack / queue
// ============================================================
const LSTACK_H = C`#ifndef STACK_H
#define STACK_H
#include <iostream>
#include "StackException.h"
using namespace std;

template <class T>
class StackNode {
public:
    StackNode(const T& e = T(), StackNode* n = nullptr) : item(e), next(n) {}
    T item;
    StackNode* next;
};

// Pointer-based stack. The top is the FRONT of the list.
template <class T>
class Stack {
public:
    Stack() : topNode(nullptr) {}
    Stack(const Stack& rhs);
    ~Stack() { while (!isEmpty()) pop(); }
    bool isEmpty() const { return topNode == nullptr; }
    void push(const T& newValue);
    T pop();                           // empty: throw StackException("StackException: stack empty on pop")
    T peek() const { if (isEmpty()) throw StackException("StackException: stack empty on peek"); return topNode->item; }
    void print() const {               // GIVEN: top first
        cout << "top ->";
        for (StackNode<T>* p = topNode; p != nullptr; p = p->next) cout << " " << p->item;
        cout << endl;
    }
private:
    StackNode<T>* topNode;
};
#include "Stack_impl.h"
#endif
`;
const LSTACK_PUSHPOP = 'template <class T>\nvoid Stack<T>::push(const T& newValue) {\n    StackNode<T>* newPtr = new StackNode<T>(newValue, topNode);\n    topNode = newPtr;\n}\n\ntemplate <class T>\nT Stack<T>::pop() {\n    if (isEmpty())\n        throw StackException("StackException: stack empty on pop");\n    StackNode<T>* temp = topNode;\n    T item = temp->item;\n    topNode = topNode->next;\n    delete temp;\n    return item;\n}\n';
const LSTACK_COPY = 'template <class T>\nStack<T>::Stack(const Stack& rhs) {\n    if (rhs.topNode == nullptr) {\n        topNode = nullptr;\n        return;\n    }\n    topNode = new StackNode<T>(rhs.topNode->item, nullptr);\n    StackNode<T>* last = topNode;           // last node of the copy\n    for (StackNode<T>* p = rhs.topNode->next; p != nullptr; p = p->next) {\n        last->next = new StackNode<T>(p->item, nullptr);\n        last = last->next;\n    }\n}\n';
FAM('impl-linked', 'Linked stack & queue', 'impl', 'Stack = insert/remove at the front. Queue = insert at the back, remove at the front: two special cases.');
IMPL({ id: 'impl-lstack', fam: 'impl-linked', style: 'lab', title: 'Linked Stack: push + pop', files: [
    { name: 'Stack_impl.h', starter: 'template <class T>\nvoid Stack<T>::push(const T& newValue) {\n    // TODO\n}\n\ntemplate <class T>\nT Stack<T>::pop() {\n    // TODO\n    return T();\n}\n\n' + LSTACK_COPY, solution: LSTACK_PUSHPOP + '\n' + LSTACK_COPY },
    { name: 'Stack.h', locked: true, src: LSTACK_H }, { name: 'StackException.h', locked: true, src: HANDOUT_EXC }],
  desc: 'Implement <code>push</code> and <code>pop</code> for the pointer-based stack. The top is the first node; <code>pop</code> must throw on an empty stack and delete the removed node.',
  hints: ['Both operations work at the front of the list: O(1), no special cases.', 'push: new node whose next is the old top, then topNode = it. pop: check empty, save node and item, move topNode, delete, return.', 'StackNode<T>* temp = topNode;\nT item = temp->item;\ntopNode = ____;\ndelete temp;\nreturn item;'],
  tests: [
    T_('Stack 1: push/pop/peek', ['!Stack<int> s;', 's.push(1); s.push(2); s.push(3);', 's.print();', 'cout << s.pop() << " " << s.peek() << endl;', 'cout << s.pop() << s.pop() << endl;', 'cout << boolalpha << s.isEmpty() << endl;'], SX),
    T_('Stack 2: pop empty', ['!Stack<int> s;', 'cout << s.pop() << endl;', 's.push(5);', 'cout << s.pop() << endl;', 'cout << s.pop() << endl;'], SX),
    T_('Stack 3: destructor frees everything', ['!Stack<int>* s = new Stack<int>();', 's->push(1); s->push(2);', '!delete s;', 'cout << "ok" << endl;'], SX),
  ] });
IMPL({ id: 'impl-lstack-copy', fam: 'impl-linked', style: 'lab', title: 'Linked Stack: copy constructor', files: [
    { name: 'Stack_impl.h', starter: LSTACK_PUSHPOP + '\ntemplate <class T>\nStack<T>::Stack(const Stack& rhs) {\n    // TODO\n}\n', solution: LSTACK_PUSHPOP + '\n' + LSTACK_COPY },
    { name: 'Stack.h', locked: true, src: LSTACK_H }, { name: 'StackException.h', locked: true, src: HANDOUT_EXC }],
  desc: 'Write the copy constructor: a <b>deep</b> copy that keeps the <b>same order</b> (the copy\'s top equals the original\'s top). Classic mistake: copying with push reverses the order.',
  checks: { noRecursion: true },
  hints: ['Walk rhs from top to bottom and APPEND each item to the end of the new list — so keep a pointer to the copy\'s last node.', 'Empty rhs → topNode = nullptr. Otherwise create the first node, then for every following node: last->next = new node; last = last->next.', 'last->next = new StackNode<T>(p->item, nullptr);\nlast = ____;'],
  tests: [
    T_('Stack 4: copy keeps order and is deep', ['!Stack<int> a;', 'a.push(1); a.push(2); a.push(3);', '!Stack<int> b(a);', 'b.print();', 'a.pop();', 'b.push(9);', 'a.print();', 'b.print();'], SX),
    T_('Stack 5: copy of empty', ['!Stack<int> a;', '!Stack<int> b(a);', 'b.push(4);', 'a.print();', 'b.print();'], SX),
  ] });
const LQUEUE_H = C`#ifndef QUEUE_H
#define QUEUE_H
#include <iostream>
#include "StackException.h"   // also defines QueueException
using namespace std;

template <class T>
class QueueNode {
public:
    QueueNode(const T& e = T(), QueueNode* n = nullptr) : item(e), next(n) {}
    T item;
    QueueNode* next;
};

template <class T>
class Queue {
public:
    Queue() : backNode(nullptr), frontNode(nullptr) {}
    ~Queue() { while (!isEmpty()) dequeue(); }
    bool isEmpty() const { return backNode == nullptr; }
    void enqueue(const T& newValue);
    T dequeue();                       // empty: throw QueueException("empty")
    T peek() const { if (isEmpty()) throw QueueException("empty"); return frontNode->item; }
    void print() const {               // GIVEN: also shows where backNode points
        cout << "front ->";
        for (QueueNode<T>* p = frontNode; p != nullptr; p = p->next) cout << " " << p->item;
        cout << " <- back(" ;
        if (backNode) cout << backNode->item; else cout << "NULL";
        cout << ")" << endl;
    }
private:
    QueueNode<T>* backNode;
    QueueNode<T>* frontNode;
};
#include "Queue_impl.h"
#endif
`;
IMPL({ id: 'impl-lqueue', fam: 'impl-linked', style: 'lab', title: 'Linked Queue: enqueue + dequeue', files: [
    { name: 'Queue_impl.h', starter: 'template <class T>\nvoid Queue<T>::enqueue(const T& newValue) {\n    // TODO\n}\n\ntemplate <class T>\nT Queue<T>::dequeue() {\n    // TODO\n    return T();\n}\n',
      solution: 'template <class T>\nvoid Queue<T>::enqueue(const T& newValue) {\n    QueueNode<T>* newPtr = new QueueNode<T>(newValue, nullptr);\n    if (isEmpty())\n        frontNode = newPtr;           // special case: empty queue\n    else\n        backNode->next = newPtr;\n    backNode = newPtr;\n}\n\ntemplate <class T>\nT Queue<T>::dequeue() {\n    if (isEmpty())\n        throw QueueException("empty");\n    QueueNode<T>* tmpNode = frontNode;\n    T item = tmpNode->item;\n    if (frontNode == backNode) {       // special case: one element\n        frontNode = nullptr;\n        backNode = nullptr;\n    } else\n        frontNode = frontNode->next;\n    delete tmpNode;\n    return item;\n}\n' },
    { name: 'Queue.h', locked: true, src: LQUEUE_H }, { name: 'StackException.h', locked: true, src: HANDOUT_EXC }],
  desc: 'Implement <code>enqueue</code> and <code>dequeue</code> with <code>frontNode</code> and <code>backNode</code>. Two special cases: enqueue into an empty queue sets frontNode too; removing the last element sets <b>both</b> pointers to nullptr.',
  hints: ['Insert at the back (through backNode), remove at the front (through frontNode).', 'If you forget backNode = nullptr when the last element leaves, isEmpty() (which tests backNode) lies and the next enqueue writes into freed memory.', 'if (frontNode == backNode) { frontNode = nullptr; backNode = ____; }\nelse frontNode = frontNode->next;'],
  tests: [
    T_('Queue 1: FIFO', ['!Queue<int> q;', 'q.enqueue(1); q.enqueue(2); q.enqueue(3);', 'q.print();', 'cout << q.dequeue() << " " << q.peek() << endl;', 'cout << q.dequeue() << q.dequeue() << endl;', 'q.print();'], QX),
    T_('Queue 2: empty then reuse', ['!Queue<int> q;', 'q.enqueue(4);', 'cout << q.dequeue() << endl;', 'q.enqueue(5); q.enqueue(6);', 'q.print();', 'cout << q.dequeue() << q.dequeue() << endl;', 'cout << q.dequeue() << endl;'], QX),
  ] });
const CQ_H = C`#ifndef CQUEUE_H
#define CQUEUE_H
#include <iostream>
#include "StackException.h"   // also defines QueueException
using namespace std;

template <class T>
class QueueNode {
public:
    QueueNode(const T& e = T(), QueueNode* n = nullptr) : item(e), next(n) {}
    T item;
    QueueNode* next;
};

// Circular linked queue with ONE external pointer.
// backNode = last node, the front is backNode->next; a single node points to itself.
template <class T>
class CQueue {
public:
    CQueue() : backNode(nullptr) {}
    ~CQueue() { while (!isEmpty()) dequeue(); }
    bool isEmpty() const { return backNode == nullptr; }
    void enqueue(const T& newValue);
    T dequeue();                       // empty: throw QueueException("empty")
    void print() const {               // GIVEN
        cout << "front ->";
        if (backNode) { QueueNode<T>* p = backNode->next; int g = 0; while (true) { cout << " " << p->item; if (p == backNode) break; p = p->next; if (++g > 50) { cout << " ...RING BROKEN"; break; } } }
        cout << endl;
    }
private:
    QueueNode<T>* backNode;
};
#include "CQueue_impl.h"
#endif
`;
IMPL({ id: 'impl-cqueue', fam: 'impl-linked', style: 'lab', title: 'Circular linked queue (one pointer)', files: [
    { name: 'CQueue_impl.h', starter: 'template <class T>\nvoid CQueue<T>::enqueue(const T& newValue) {\n    // TODO\n}\n\ntemplate <class T>\nT CQueue<T>::dequeue() {\n    // TODO\n    return T();\n}\n',
      solution: 'template <class T>\nvoid CQueue<T>::enqueue(const T& newValue) {\n    QueueNode<T>* newPtr = new QueueNode<T>(newValue, nullptr);\n    if (isEmpty())\n        newPtr->next = newPtr;            // one node points to itself\n    else {\n        newPtr->next = backNode->next;     // new node -> front\n        backNode->next = newPtr;\n    }\n    backNode = newPtr;\n}\n\ntemplate <class T>\nT CQueue<T>::dequeue() {\n    if (isEmpty())\n        throw QueueException("empty");\n    QueueNode<T>* frontNode = backNode->next;\n    T item = frontNode->item;\n    if (frontNode == backNode)\n        backNode = nullptr;\n    else\n        backNode->next = frontNode->next;\n    delete frontNode;\n    return item;\n}\n' },
    { name: 'CQueue.h', locked: true, src: CQ_H }, { name: 'StackException.h', locked: true, src: HANDOUT_EXC }],
  desc: 'Only <code>backNode</code> exists; the front is <code>backNode-&gt;next</code>. Implement <code>enqueue</code> and <code>dequeue</code>.',
  hints: ['Same as CircularList InsertBack / RemoveFront.', 'enqueue: link the new node between back and front, then it becomes the back. dequeue: if front == back the queue becomes empty.', 'newPtr->next = backNode->next;\nbackNode->next = newPtr;\nbackNode = ____;'],
  tests: [
    T_('CQueue 1: FIFO', ['!CQueue<int> q;', 'q.enqueue(1); q.enqueue(2); q.enqueue(3);', 'q.print();', 'cout << q.dequeue() << q.dequeue() << endl;', 'q.print();', 'cout << q.dequeue() << endl;', 'cout << q.dequeue() << endl;'], QX),
    T_('CQueue 2: single node ring', ['!CQueue<int> q;', 'q.enqueue(4);', 'q.print();', 'cout << q.dequeue() << endl;', 'q.enqueue(5); q.enqueue(6);', 'q.print();'], QX),
  ] });

// ============================================================
//  Composite structures
// ============================================================
FAM('impl-comp', 'Composite structures', 'impl', 'Build one ADT out of others: two stacks → queue, two queues → stack, stack + min stack, array of queues, sorted list → priority queue.');
const ADT_IF_FILES = [{ name: 'Stack.h', locked: true, noload: true, src: STACK_IF }, { name: 'Queue.h', locked: true, noload: true, src: QUEUE_IF }];
const QFS_H = C`#include "Stack.h"
// A queue built from two stacks (Stack interface only)
class QueueFromStacks {
public:
    bool isEmpty() const { return stackIn.isEmpty() && stackOut.isEmpty(); }
    void enqueue(int x);
    int dequeue();          // empty: throw QueueException("QueueException: empty queue")
private:
    Stack<int> stackIn;
    Stack<int> stackOut;
};
`;
IMPL({ id: 'comp-qfs', fam: 'impl-comp', style: 'exam', title: 'QueueFromStacks', support: 'adt', checks: { noRecursion: true }, files: [
    { name: 'QueueFromStacks.cpp', starter: '#include "QueueFromStacks.h"\n\nvoid QueueFromStacks::enqueue(int x) {\n    // TODO\n}\n\nint QueueFromStacks::dequeue() {\n    // TODO\n    return 0;\n}\n',
      solution: '#include "QueueFromStacks.h"\n\nvoid QueueFromStacks::enqueue(int x) {\n    stackIn.push(x);\n}\n\nint QueueFromStacks::dequeue() {\n    if (stackOut.isEmpty()) {\n        if (stackIn.isEmpty())\n            throw QueueException("QueueException: empty queue");\n        while (!stackIn.isEmpty())\n            stackOut.push(stackIn.pop());   // reverse: oldest on top\n    }\n    return stackOut.pop();\n}\n' },
    { name: 'QueueFromStacks.h', locked: true, src: QFS_H }].concat(ADT_IF_FILES),
  desc: 'Implement <code>enqueue</code> and <code>dequeue</code> using only the two stacks. Non-recursive. Amortised O(1).',
  hints: ['stackIn receives; stackOut serves. Pouring In into Out reverses the order, so the oldest element ends on top of Out.', 'Only pour when stackOut is empty — pouring onto a non-empty stackOut breaks FIFO.', 'if (stackOut.isEmpty()) {\n    if (stackIn.isEmpty()) throw ...;\n    while (!stackIn.isEmpty()) stackOut.push(____);\n}\nreturn stackOut.pop();'],
  tests: [
    T_('QFS 1: interleaved', ['!QueueFromStacks q;', 'q.enqueue(1); q.enqueue(2);', 'cout << q.dequeue() << endl;', 'q.enqueue(3);', 'cout << q.dequeue() << q.dequeue() << endl;', 'cout << boolalpha << q.isEmpty() << endl;'], QX),
    T_('QFS 2: refill only when empty', ['!QueueFromStacks q;', 'q.enqueue(5); q.enqueue(6); q.enqueue(7);', 'cout << q.dequeue() << endl;', 'q.enqueue(8);', 'cout << q.dequeue() << q.dequeue() << q.dequeue() << endl;', 'cout << q.dequeue() << endl;'], QX),
  ] });
const SFQ_H = C`#include "Queue.h"
// A stack built from two queues (Queue interface only).
class StackFromQueues {
public:
    bool isEmpty() const { return q1.isEmpty(); }
    void push(int x);        // make push O(n) so that pop/top are O(1)
    int pop();               // empty: throw StackException("StackException: empty stack")
    int top() const;         // empty: throw StackException("StackException: empty stack")
private:
    Queue<int> q1;           // invariant: q1's FRONT is the stack's TOP
    Queue<int> q2;           // helper, empty between operations
};
`;
IMPL({ id: 'comp-sfq', fam: 'impl-comp', style: 'exam', title: 'StackFromQueues', support: 'adt', checks: { noRecursion: true }, files: [
    { name: 'StackFromQueues.cpp', starter: '#include "StackFromQueues.h"\n\nvoid StackFromQueues::push(int x) {\n    // TODO\n}\n\nint StackFromQueues::pop() {\n    // TODO\n    return 0;\n}\n\nint StackFromQueues::top() const {\n    // TODO\n    return 0;\n}\n',
      solution: '#include "StackFromQueues.h"\n\nvoid StackFromQueues::push(int x) {\n    q2.enqueue(x);                  // newest first\n    while (!q1.isEmpty())\n        q2.enqueue(q1.dequeue());   // then everything older\n    while (!q2.isEmpty())\n        q1.enqueue(q2.dequeue());   // move back so q1 holds it all\n}\n\nint StackFromQueues::pop() {\n    if (q1.isEmpty())\n        throw StackException("StackException: empty stack");\n    return q1.dequeue();\n}\n\nint StackFromQueues::top() const {\n    if (q1.isEmpty())\n        throw StackException("StackException: empty stack");\n    return q1.peek();\n}\n' },
    { name: 'StackFromQueues.h', locked: true, src: SFQ_H }].concat(ADT_IF_FILES),
  desc: 'Implement a stack with two queues. Keep the invariant "the front of q1 is the top of the stack": then pop and top are O(1) and push does the work.',
  hints: ['To put x in FRONT of a queue you have to rebuild it: x first, then the old content.', 'push: enqueue x into the empty q2, move all of q1 behind it, then move everything back to q1 (or swap roles).', 'q2.enqueue(x);\nwhile (!q1.isEmpty()) q2.enqueue(q1.dequeue());\nwhile (!q2.isEmpty()) q1.enqueue(____);'],
  tests: [
    T_('SFQ 1: LIFO', ['!StackFromQueues s;', 's.push(1); s.push(2); s.push(3);', 'cout << s.top() << " " << s.pop() << " " << s.pop() << endl;', 's.push(4);', 'cout << s.pop() << s.pop() << endl;', 'cout << boolalpha << s.isEmpty() << endl;'], SX),
    T_('SFQ 2: empty', ['!StackFromQueues s;', 'cout << s.pop() << endl;', 'cout << s.top() << endl;'], SX),
  ] });
const MIN_H = C`#include "Stack.h"
// Stack that also returns its minimum in O(1).
class MinStack {
public:
    bool isEmpty() const { return values.isEmpty(); }
    void push(int x);
    int pop();               // empty: throw StackException("StackException: empty")
    int getMin() const;      // empty: throw StackException("StackException: empty")
private:
    Stack<int> values;       // all elements
    Stack<int> mins;         // mins.peek() == minimum of values (see hint)
};
`;
IMPL({ id: 'comp-minStack', fam: 'impl-comp', style: 'exam', title: 'MinStack (getMin in O(1))', support: 'adt', checks: { noRecursion: true }, files: [
    { name: 'MinStack.cpp', starter: '#include "MinStack.h"\n\nvoid MinStack::push(int x) {\n    // TODO\n}\n\nint MinStack::pop() {\n    // TODO\n    return 0;\n}\n\nint MinStack::getMin() const {\n    // TODO\n    return 0;\n}\n',
      solution: '#include "MinStack.h"\n\nvoid MinStack::push(int x) {\n    values.push(x);\n    if (mins.isEmpty() || x <= mins.peek())   // <= keeps duplicates of the min\n        mins.push(x);\n}\n\nint MinStack::pop() {\n    if (values.isEmpty())\n        throw StackException("StackException: empty");\n    int x = values.pop();\n    if (x == mins.peek())\n        mins.pop();\n    return x;\n}\n\nint MinStack::getMin() const {\n    if (mins.isEmpty())\n        throw StackException("StackException: empty");\n    return mins.peek();\n}\n' },
    { name: 'MinStack.h', locked: true, src: MIN_H }].concat(ADT_IF_FILES),
  desc: '<code>push</code>, <code>pop</code> and <code>getMin</code> must all be O(1). Use the second stack to remember the minimum at every height.',
  hints: ['mins holds the history of minimums: its top is the current minimum.', 'Push onto mins when x <= current min (use <= so duplicates of the minimum survive one pop). On pop, if the popped value equals mins.peek(), pop mins too.', 'values.push(x);\nif (mins.isEmpty() || x <= mins.peek()) mins.push(x);'],
  tests: [
    T_('MinStack 1: min follows pops', ['!MinStack s;', 's.push(5); s.push(3); s.push(7); s.push(3); s.push(1);', 'cout << s.getMin() << endl;', 's.pop();', 'cout << s.getMin() << endl;', 's.pop();', 'cout << s.getMin() << endl;', 's.pop(); s.pop();', 'cout << s.getMin() << endl;'], SX),
    T_('MinStack 2: empty', ['!MinStack s;', 'cout << s.getMin() << endl;', 's.push(2);', 'cout << s.pop() << endl;', 'cout << s.pop() << endl;'], SX),
  ] });
const LB_H = C`#include <iostream>
#include "Queue.h"
using namespace std;

// n checkout lines. A new customer joins the SHORTEST line (lowest index on ties).
// The Queue interface has no size(), so the class keeps its own counters.
class LoadBalancer {
public:
    LoadBalancer(int n);
    ~LoadBalancer();
    int join(int customer);          // returns the line index chosen
    int serve(int line);             // dequeue from that line; throws QueueException if empty
    int waiting() const;             // total customers in all lines
    void print() const;              // GIVEN in LoadBalancer.cpp
private:
    Queue<int>* lines;               // dynamic array of n queues
    int* sizes;                      // sizes[i] = number of customers in lines[i]
    int n;
};
`;
IMPL({ id: 'comp-loadBalancer', fam: 'impl-comp', style: 'hw', title: 'LoadBalancer: array of queues', support: 'adt', files: [
    { name: 'LoadBalancer.cpp', starter: '#include "LoadBalancer.h"\n\nLoadBalancer::LoadBalancer(int n) {\n    // TODO: allocate n queues and n counters\n}\n\nLoadBalancer::~LoadBalancer() {\n    // TODO\n}\n\nint LoadBalancer::join(int customer) {\n    // TODO\n    return 0;\n}\n\nint LoadBalancer::serve(int line) {\n    // TODO\n    return 0;\n}\n\nint LoadBalancer::waiting() const {\n    // TODO\n    return 0;\n}\n\nvoid LoadBalancer::print() const {   // GIVEN (uses a copy of each queue)\n    for (int i = 0; i < n; i++) {\n        Queue<int> c = lines[i];\n        cout << "line " << i << " (" << sizes[i] << "):";\n        while (!c.isEmpty()) cout << " " << c.dequeue();\n        cout << endl;\n    }\n}\n',
      solution: '#include "LoadBalancer.h"\n\nLoadBalancer::LoadBalancer(int n) {\n    this->n = n;\n    lines = new Queue<int>[n];\n    sizes = new int[n];\n    for (int i = 0; i < n; i++)\n        sizes[i] = 0;\n}\n\nLoadBalancer::~LoadBalancer() {\n    delete[] lines;      // destroys every Queue in the array\n    delete[] sizes;\n}\n\nint LoadBalancer::join(int customer) {\n    int best = 0;\n    for (int i = 1; i < n; i++)\n        if (sizes[i] < sizes[best])\n            best = i;\n    lines[best].enqueue(customer);\n    sizes[best]++;\n    return best;\n}\n\nint LoadBalancer::serve(int line) {\n    int c = lines[line].dequeue();   // throws if empty, sizes unchanged\n    sizes[line]--;\n    return c;\n}\n\nint LoadBalancer::waiting() const {\n    int total = 0;\n    for (int i = 0; i < n; i++)\n        total += sizes[i];\n    return total;\n}\n\nvoid LoadBalancer::print() const {   // GIVEN (uses a copy of each queue)\n    for (int i = 0; i < n; i++) {\n        Queue<int> c = lines[i];\n        cout << "line " << i << " (" << sizes[i] << "):";\n        while (!c.isEmpty()) cout << " " << c.dequeue();\n        cout << endl;\n    }\n}\n' },
    { name: 'LoadBalancer.h', locked: true, src: LB_H }].concat(ADT_IF_FILES),
  desc: 'An array of queues (customers join the shortest line). Allocate the arrays with <code>new[]</code> and release them with <code>delete[]</code>. <code>join</code> picks the shortest line (lowest index on ties). <code>serve</code> must not change the counter if the dequeue throws.',
  hints: ['new Queue<int>[n] default-constructs n queues; delete[] lines destroys all of them.', 'Keep sizes[] in sync with every enqueue/dequeue. In serve, dequeue first (it may throw) and only then decrement.', 'int best = 0;\nfor (int i = 1; i < n; i++) if (sizes[i] < sizes[best]) best = i;\nlines[best].enqueue(customer);\nsizes[best]++;'],
  tests: [
    T_('LoadBalancer 1: shortest line', ['!LoadBalancer lb(3);', '!for (int c = 1; c <= 5; c++) cout << lb.join(c) << " ";', 'cout << endl;', 'lb.print();', 'cout << lb.waiting() << endl;'], QX),
    T_('LoadBalancer 2: serve', ['!LoadBalancer lb(2);', 'lb.join(1); lb.join(2); lb.join(3);', 'cout << lb.serve(0) << endl;', 'cout << lb.join(4) << endl;', 'lb.print();', 'cout << lb.serve(1) << endl;', 'cout << lb.serve(1) << endl;', 'lb.print();'], QX),
    T_('LoadBalancer 3: destructor', ['!LoadBalancer* lb = new LoadBalancer(4);', 'lb->join(1);', '!delete lb;', 'cout << "ok" << endl;'], QX),
  ] });
const PQ_H = C`#ifndef PQ_H
#define PQ_H
#include <iostream>
#include <string>
#include "Exception.h"
using namespace std;

struct Task {
    string name;
    int priority;                     // larger = more urgent
};

struct PQNode {
    Task task;
    PQNode* next;
    PQNode(const Task& t, PQNode* n = NULL) : task(t), next(n) {}
};

// Priority queue on a SORTED singly linked list (highest priority at the front).
// Equal priorities are served in arrival order (FIFO) — the queue must be stable.
class PriorityQueue {
public:
    PriorityQueue() : head(NULL), count(0) {}
    ~PriorityQueue();
    void Insert(const string& name, int priority);
    Task RemoveMax();                 // throws EmptyCollectionException
    const Task& PeekMax() const;      // throws EmptyCollectionException
    size_t GetSize() const { return count; }
    void Print() const {              // GIVEN
        cout << "{";
        for (PQNode* p = head; p != NULL; p = p->next) cout << (p == head ? "" : ", ") << p->task.name << ":" << p->task.priority;
        cout << "}" << endl;
    }
private:
    PQNode* head;
    size_t count;
};
#endif
`;
IMPL({ id: 'comp-pq', fam: 'impl-comp', style: 'hw', title: 'PriorityQueue on a sorted list', files: [
    { name: 'PriorityQueue.cpp', starter: '#include "PriorityQueue.h"\n\nPriorityQueue::~PriorityQueue() {\n    // TODO\n}\n\nvoid PriorityQueue::Insert(const string& name, int priority) {\n    // TODO\n}\n\nTask PriorityQueue::RemoveMax() {\n    // TODO\n    return head->task;\n}\n\nconst Task& PriorityQueue::PeekMax() const {\n    // TODO\n    return head->task;\n}\n',
      solution: '#include "PriorityQueue.h"\n\nPriorityQueue::~PriorityQueue() {\n    while (head != NULL) {\n        PQNode* n = head->next;\n        delete head;\n        head = n;\n    }\n}\n\nvoid PriorityQueue::Insert(const string& name, int priority) {\n    Task t;\n    t.name = name;\n    t.priority = priority;\n    if (head == NULL || priority > head->task.priority) {   // strictly greater: stable\n        head = new PQNode(t, head);\n    } else {\n        PQNode* p = head;\n        while (p->next != NULL && p->next->task.priority >= priority)\n            p = p->next;                                     // skip equal ones too (FIFO)\n        p->next = new PQNode(t, p->next);\n    }\n    count++;\n}\n\nTask PriorityQueue::RemoveMax() {\n    if (head == NULL)\n        throw EmptyCollectionException();\n    PQNode* old = head;\n    Task t = old->task;\n    head = head->next;\n    delete old;\n    count--;\n    return t;\n}\n\nconst Task& PriorityQueue::PeekMax() const {\n    if (head == NULL)\n        throw EmptyCollectionException();\n    return head->task;\n}\n' },
    { name: 'PriorityQueue.h', locked: true, src: PQ_H }, { name: 'Exception.h', locked: true, src: HW_EXC }],
  desc: 'Keep the list sorted by priority (highest first) so <code>RemoveMax</code> is O(1); <code>Insert</code> is O(n). Among equal priorities the earlier insertion must come out first: think about <code>&gt;</code> vs <code>&gt;=</code>.',
  hints: ['Sorted insert, descending. Stability decides the comparison operators.', 'New front only if priority is STRICTLY greater than the head\'s. Otherwise advance while the next node\'s priority is >= the new one, so equal priorities stay in arrival order.', 'while (p->next != NULL && p->next->task.priority >= priority)\n    p = p->next;\np->next = new PQNode(t, ____);'],
  tests: [
    T_('PQ 1: order and stability', ['!PriorityQueue pq;', 'pq.Insert("a", 2); pq.Insert("b", 5); pq.Insert("c", 2); pq.Insert("d", 5); pq.Insert("e", 1);', 'pq.Print();', 'cout << pq.RemoveMax().name << pq.RemoveMax().name << pq.RemoveMax().name << endl;', 'pq.Print();', 'cout << pq.GetSize() << endl;'], ['EmptyCollectionException']),
    T_('PQ 2: empty', ['!PriorityQueue pq;', 'cout << pq.RemoveMax().name << endl;', 'cout << pq.PeekMax().name << endl;', 'pq.Insert("x", 3);', 'cout << pq.PeekMax().name << endl;'], ['EmptyCollectionException']),
  ] });

// ============================================================
//  Extra packs: hard relinking, more stack/queue
// ============================================================

// ---------- Hard relinking ----------
FAM('hard-relink', 'Hard relinking (no data swaps)', 'algo', 'Name every node you will touch (before, a, b, after) BEFORE changing any link. Then draw the target picture and write one assignment per arrow.');

ND({ id: 'node-swapNodes', fam: 'hard-relink', title: 'swapNodes(head, i, j)', target: 'swapNodes', checks: { noNew: true, relink: true, noRecursion: true },
  desc: 'Swap the nodes at positions <code>i</code> and <code>j</code> (0-based, both valid, maybe equal, maybe <code>i &gt; j</code>) by <b>relinking</b>. Data writes are not allowed.<br><code>1→2→3→4→5→6</code>, (1, 4) ⇒ <code>1→5→3→4→2→6</code><br>Two traps: one of them may be the head, and they may be neighbours.',
  stub: 'template <typename T>\nvoid swapNodes(Node<T>*& head, int i, int j) {\n    \n}\n',
  sol: C`template <typename T>
void swapNodes(Node<T>*& head, int i, int j) {
    if (i == j) return;
    if (i > j) { int t = i; i = j; j = t; }      // now i < j
    Node<T>* prevA = nullptr;
    Node<T>* a = head;
    for (int k = 0; k < i; k++) { prevA = a; a = a->next; }
    Node<T>* prevB = a;
    Node<T>* b = a->next;
    for (int k = i + 1; k < j; k++) { prevB = b; b = b->next; }
    if (prevA == nullptr) head = b;              // a was the head
    else prevA->next = b;
    if (a->next == b) {                          // neighbours: prevA -> b -> a -> rest
        a->next = b->next;
        b->next = a;
    } else {                                     // prevA -> b -> (a's old rest) ... prevB -> a -> (b's old rest)
        Node<T>* t = a->next;
        a->next = b->next;
        b->next = t;
        prevB->next = a;
    }
}`,
  hints: ['Make i < j first. You need four pointers: prevA, a, prevB, b. prevA == nullptr means a is the head.', 'Hang b where a was (head or prevA->next). Neighbours (a->next == b): a->next = b->next; b->next = a. Otherwise swap the two "next"s with a temp and set prevB->next = a.', 'if (prevA == nullptr) head = ____; else prevA->next = ____;\nif (a->next == b) { a->next = ____; b->next = ____; }\nelse { Node<T>* t = a->next; a->next = ____; b->next = ____; prevB->next = ____; }'],
  tests: [nt('far apart (1, 4)', { h: [1, 2, 3, 4, 5, 6] }, 'swapNodes(h, 1, 4);', { print: ['h'] }), nt('neighbours (1, 2)', { h: [1, 2, 3, 4] }, 'swapNodes(h, 1, 2);', { print: ['h'] }), nt('head with last (0, 3)', { h: [1, 2, 3, 4] }, 'swapNodes(h, 0, 3);', { print: ['h'] }), nt('head neighbours (0, 1)', { h: [1, 2, 3] }, 'swapNodes(h, 0, 1);', { print: ['h'] }), nt('i > j (4, 2)', { h: [1, 2, 3, 4, 5] }, 'swapNodes(h, 4, 2);', { print: ['h'] }), nt('same index', { h: [1, 2] }, 'swapNodes(h, 1, 1);', { print: ['h'] }), nt('only two (1, 0)', { h: [7, 8] }, 'swapNodes(h, 1, 0);', { print: ['h'] })] });

ND({ id: 'node-insertionSort', fam: 'hard-relink', title: 'insertionSort(head)', target: 'insertionSort', checks: { noNew: true, relink: true, noRecursion: true },
  desc: 'Sort the list in ascending order with <b>insertion sort by relinking</b>: take nodes off the input one at a time and insert each into a growing sorted list. Return the new head. No new nodes, no data writes. Equal values keep their order.',
  stub: 'template <typename T>\nNode<T>* insertionSort(Node<T>* head) {\n    \n}\n',
  sol: C`template <typename T>
Node<T>* insertionSort(Node<T>* head) {
    Node<T>* sorted = nullptr;
    while (head != nullptr) {
        Node<T>* cur = head;                     // detach the first input node
        head = head->next;
        if (sorted == nullptr || cur->data < sorted->data) {
            cur->next = sorted;                  // new smallest: becomes the sorted head
            sorted = cur;
        } else {
            Node<T>* p = sorted;                 // stop at the last node <= cur
            while (p->next != nullptr && p->next->data <= cur->data)
                p = p->next;
            cur->next = p->next;
            p->next = cur;
        }
    }
    return sorted;
}`,
  hints: ['Two lists: the unsorted input (head) and the sorted result (starts empty). Detach the first input node BEFORE you change its next.', 'Insert cur: if it goes before the sorted head, it becomes the head. Otherwise walk p while p->next->data <= cur->data, then link cur after p.', 'Node<T>* cur = head;\nhead = ____;\n...\ncur->next = ____;\np->next = ____;'],
  tests: [nt('mixed', { h: [4, 1, 3, 2] }, 'h = insertionSort(h);', { print: ['h'] }), nt('empty', { h: [] }, 'h = insertionSort(h);', { print: ['h'] }), nt('one', { h: [5] }, 'h = insertionSort(h);', { print: ['h'] }), nt('already sorted', { h: [1, 2, 3] }, 'h = insertionSort(h);', { print: ['h'] }), nt('reversed', { h: [5, 4, 3, 2, 1] }, 'h = insertionSort(h);', { print: ['h'] }), nt('duplicates', { h: [2, 1, 2, 1, 0] }, 'h = insertionSort(h);', { print: ['h'] })] });

ND({ id: 'node-selectionSort', fam: 'hard-relink', title: 'selectionSort(head) — move the max', target: 'selectionSort', checks: { noNew: true, relink: true, noRecursion: true },
  desc: 'Sort ascending by <b>selection by relinking</b>: repeatedly find the <b>largest</b> remaining node, unlink it from the input, and push it onto the <b>front</b> of the result. Return the result. No new nodes, no data writes.',
  stub: 'template <typename T>\nNode<T>* selectionSort(Node<T>* head) {\n    \n}\n',
  sol: C`template <typename T>
Node<T>* selectionSort(Node<T>* head) {
    Node<T>* result = nullptr;
    while (head != nullptr) {
        Node<T>* maxPrev = nullptr;              // node BEFORE the max (nullptr: max is the head)
        Node<T>* maxNode = head;
        for (Node<T>* prev = head; prev->next != nullptr; prev = prev->next)
            if (prev->next->data > maxNode->data) { maxPrev = prev; maxNode = prev->next; }
        if (maxPrev == nullptr) head = head->next;
        else maxPrev->next = maxNode->next;
        maxNode->next = result;                  // push on the front of the result
        result = maxNode;
    }
    return result;
}`,
  hints: ['To unlink a node from a singly linked list you need the node before it, so track maxPrev together with maxNode.', 'Scan with prev and compare prev->next. Unlink (head moves if maxPrev is nullptr), then push maxNode onto the result\'s front. The largest goes in first, so it ends up last.', 'if (maxPrev == nullptr) head = ____;\nelse maxPrev->next = ____;\nmaxNode->next = ____;\nresult = ____;'],
  tests: [nt('mixed', { h: [3, 1, 4, 2] }, 'h = selectionSort(h);', { print: ['h'] }), nt('max is the head', { h: [9, 2, 5] }, 'h = selectionSort(h);', { print: ['h'] }), nt('empty', { h: [] }, 'h = selectionSort(h);', { print: ['h'] }), nt('one', { h: [1] }, 'h = selectionSort(h);', { print: ['h'] }), nt('duplicates', { h: [2, 3, 2, 3] }, 'h = selectionSort(h);', { print: ['h'] })] });

ND({ id: 'node-evenOdd', fam: 'hard-relink', title: 'evenThenOdd(head)', target: 'evenThenOdd', checks: { noNew: true, relink: true, noRecursion: true, maxDecls: 3 },
  desc: 'Rearrange so that the nodes at <b>even positions</b> (0, 2, 4, …) come first, followed by the nodes at odd positions, each group keeping its order. Return the head. O(n), no new nodes, at most 3 local pointers.<br><code>a→b→c→d→e</code> ⇒ <code>a→c→e→b→d</code>',
  stub: 'template <typename T>\nNode<T>* evenThenOdd(Node<T>* head) {\n    \n}\n',
  sol: C`template <typename T>
Node<T>* evenThenOdd(Node<T>* head) {
    if (head == nullptr || head->next == nullptr) return head;
    Node<T>* even = head;          // last node of the even chain
    Node<T>* odd = head->next;     // last node of the odd chain
    Node<T>* oddHead = odd;
    while (odd != nullptr && odd->next != nullptr) {
        even->next = odd->next;    // skip over odd
        even = even->next;
        odd->next = even->next;    // skip over the new even
        odd = odd->next;
    }
    even->next = oddHead;          // glue the chains
    return head;
}`,
  hints: ['Grow two chains at once (even and odd) by letting each one skip over the other. Remember where the odd chain starts.', 'Loop while odd and odd->next exist: even->next = odd->next; even moves; odd->next = even->next; odd moves. Finally the even chain\'s last node points to oddHead.', 'even->next = ____;\neven = even->next;\nodd->next = ____;\nodd = odd->next;\n...\neven->next = ____;'],
  tests: [nt('five', { h: [1, 2, 3, 4, 5] }, 'h = evenThenOdd(h);', { print: ['h'] }), nt('six', { h: [1, 2, 3, 4, 5, 6] }, 'h = evenThenOdd(h);', { print: ['h'] }), nt('two', { h: [1, 2] }, 'h = evenThenOdd(h);', { print: ['h'] }), nt('one', { h: [1] }, 'h = evenThenOdd(h);', { print: ['h'] }), nt('empty', { h: [] }, 'h = evenThenOdd(h);', { print: ['h'] })] });

function spliceT(name, a, b, idx) {
  let c = '    DList d;\n    DList o;\n';
  if (a.length) c += `    int a[] = {${a.join(', ')}};\n    d.build(a, ${a.length});\n`;
  if (b.length) c += `    int b[] = {${b.join(', ')}};\n    o.build(b, ${b.length});\n`;
  c += `    d.splice(${idx}, o);\n    cout << "this:  "; d.print();\n    cout << "other: "; o.print();\n`;
  return { name, code: c };
}
DL({ id: 'dll-splice', fam: 'hard-relink', title: 'splice(index, other)', target: 'splice', checks: { noNew: true, relink: true, noRecursion: true },
  desc: 'Move <b>all</b> nodes of <code>other</code> into this list so that other\'s first element ends up at position <code>index</code> (<code>0 &lt;= index &lt;= size()</code>). Afterwards <code>other</code> is empty (its dummies stay). O(index), no new nodes, no copying.<br><code>1↔2↔3</code>, other <code>8↔9</code>, index=1 ⇒ <code>1↔8↔9↔2↔3</code>',
  stub: 'void DList::splice(int index, DList& other)\n{\n    /* TODO */\n}\n',
  sol: C`void DList::splice(int index, DList& other)
{
    if (other.head->next == other.tail) return;     // nothing to move
    DNode* before = head;
    for (int i = 0; i < index; i++)
        before = before->next;
    DNode* after = before->next;
    DNode* first = other.head->next;
    DNode* last = other.tail->prev;
    before->next = first;
    first->prev = before;
    last->next = after;
    after->prev = last;
    other.head->next = other.tail;                  // other is empty again
    other.tail->prev = other.head;
}`,
  hints: ['The whole of other is one chain first..last. You insert a chain exactly like a single node, with first on the left side and last on the right side.', 'Find before (index steps from head) and after = before->next. Four links connect the chain; two more make other empty again (head <-> tail).', 'before->next = first;  first->prev = ____;\nlast->next = ____;     after->prev = ____;\nother.head->next = ____;\nother.tail->prev = ____;'],
  tests: [spliceT('middle', [1, 2, 3], [8, 9], 1), spliceT('at the front', [1, 2], [7, 8, 9], 0), spliceT('at the end', [1, 2], [9], 2), spliceT('into empty', [], [4, 5], 0), spliceT('other empty', [1, 2], [], 1)] });

DL({ id: 'dll-reverseRange', fam: 'hard-relink', title: 'reverseRange(i, j)', target: 'reverseRange', checks: { noNew: true, relink: true, noRecursion: true },
  desc: 'Reverse the nodes at positions <code>i..j</code> (inclusive, <code>0 &lt;= i &lt;= j &lt; size()</code>) by relinking. Both directions must be right afterwards — the printer checks prev too.<br><code>1↔2↔3↔4↔5</code>, (1, 3) ⇒ <code>1↔4↔3↔2↔5</code>',
  stub: 'void DList::reverseRange(int i, int j)\n{\n    /* TODO */\n}\n',
  sol: C`void DList::reverseRange(int i, int j)
{
    DNode* before = head;
    for (int k = 0; k < i; k++)
        before = before->next;
    DNode* first = before->next;          // will be the LAST node of the range
    DNode* last = first;
    for (int k = i; k < j; k++)
        last = last->next;
    DNode* after = last->next;
    DNode* p = first;
    while (p != after) {                  // swap each node's two arrows
        DNode* nxt = p->next;
        p->next = p->prev;
        p->prev = nxt;
        p = nxt;
    }
    before->next = last;                  // reconnect both ends
    last->prev = before;
    first->next = after;
    after->prev = first;
}`,
  hints: ['In a doubly linked list, reversing a segment = swapping next and prev of every node in it, then fixing the 4 links at the two borders.', 'Save before, first, last, after BEFORE flipping anything. Walk from first to after using the saved next (p->next is about to change).', 'DNode* nxt = p->next;\np->next = ____;\np->prev = ____;\np = nxt;\n...\nbefore->next = last;  last->prev = ____;\nfirst->next = ____;   after->prev = ____;'],
  tests: [dllTest('middle (1, 3)', [1, 2, 3, 4, 5], 'reverseRange(1, 3)'), dllTest('whole list', [1, 2, 3, 4], 'reverseRange(0, 3)'), dllTest('first two', [1, 2, 3], 'reverseRange(0, 1)'), dllTest('single node', [1, 2, 3], 'reverseRange(2, 2)'), dllTest('last two', [1, 2, 3, 4], 'reverseRange(2, 3)')] });

// ---------- More stack / queue ----------
FAM('sq-more', 'More Stack/Queue classics', 'adt', 'Simulate with the ADT instead of reasoning about indices; peek() lets you decide before you remove.');

AD({ id: 'sq-popSequence', fam: 'sq-more', type: 'app', title: 'validPopSequence(pushed, popped, n)', target: 'validPopSequence', checks: { noRecursion: true, maxStacks: 1, maxQueues: 0 },
  desc: 'The values <code>pushed[0..n-1]</code> are pushed onto an empty stack in this order; pops may happen at any time. Return <code>true</code> if <code>popped[0..n-1]</code> can be the order in which they come out. One <code>Stack&lt;int&gt;</code>, O(n).<br>push 1 2 3 4 5: <code>4 5 3 2 1</code> ⇒ true, <code>4 3 5 1 2</code> ⇒ false',
  stub: 'bool validPopSequence(const int pushed[], const int popped[], int n) {\n    \n}\n',
  sol: C`bool validPopSequence(const int pushed[], const int popped[], int n) {
    Stack<int> s;
    int j = 0;                                  // next value that must come out
    for (int i = 0; i < n; i++) {
        s.push(pushed[i]);
        while (!s.isEmpty() && j < n && s.peek() == popped[j]) {
            s.pop();                            // pop greedily while the top is the one we need
            j++;
        }
    }
    return j == n;
}`,
  hints: ['Just simulate: push in the given order and pop whenever the top is the next value that must come out.', 'Keep j = index of the next expected pop. After each push, pop as long as s.peek() == popped[j]. At the end, everything must have come out.', 's.push(pushed[i]);\nwhile (!s.isEmpty() && j < n && s.peek() == ____) { s.pop(); ____; }\n...\nreturn ____;'],
  tests: [at('4 5 3 2 1', [], 'int pu[] = {1, 2, 3, 4, 5}; int po[] = {4, 5, 3, 2, 1};\ncout << validPopSequence(pu, po, 5) << endl;', []), at('4 3 5 1 2', [], 'int pu[] = {1, 2, 3, 4, 5}; int po[] = {4, 3, 5, 1, 2};\ncout << validPopSequence(pu, po, 5) << endl;', []), at('same order', [], 'int pu[] = {1, 2, 3}; int po[] = {1, 2, 3};\ncout << validPopSequence(pu, po, 3) << endl;', []), at('3 1 2', [], 'int pu[] = {1, 2, 3}; int po[] = {3, 1, 2};\ncout << validPopSequence(pu, po, 3) << endl;', []), at('empty', [], 'int pu[] = {0}; int po[] = {0};\ncout << validPopSequence(pu, po, 0) << endl;', [])] });

AD({ id: 'sq-mergeQueues', fam: 'sq-more', title: 'mergeQueues(A, B, out)', target: 'mergeQueues', checks: { noRecursion: true, maxStacks: 0, maxQueues: 0 },
  desc: 'A and B are sorted ascending (front = smallest). Move all their elements into <code>out</code> in ascending order; A and B end up empty. On ties take from A first. No extra structure.',
  stub: 'template <class T>\nvoid mergeQueues(Queue<T>& A, Queue<T>& B, Queue<T>& out) {\n    \n}\n',
  sol: C`template <class T>
void mergeQueues(Queue<T>& A, Queue<T>& B, Queue<T>& out) {
    while (!A.isEmpty() && !B.isEmpty()) {
        if (A.peek() <= B.peek()) out.enqueue(A.dequeue());
        else out.enqueue(B.dequeue());
    }
    while (!A.isEmpty()) out.enqueue(A.dequeue());
    while (!B.isEmpty()) out.enqueue(B.dequeue());
}`,
  hints: ['Same as merging two sorted lists, but peek() replaces looking at the head node.', 'While both are non-empty, dequeue the smaller front into out. Then drain whichever is left.', 'if (A.peek() <= B.peek()) out.enqueue(____);\nelse out.enqueue(____);'],
  tests: [at('interleaved', [['Q', 'A', [1, 4, 6]], ['Q', 'B', [2, 3, 7, 8]], ['Q', 'out', []]], 'mergeQueues(A, B, out);', ['Q out', 'Q A', 'Q B']), at('B first', [['Q', 'A', [5, 9]], ['Q', 'B', [1, 2]], ['Q', 'out', []]], 'mergeQueues(A, B, out);', ['Q out', 'Q A', 'Q B']), at('ties', [['Q', 'A', [2, 2]], ['Q', 'B', [2]], ['Q', 'out', []]], 'mergeQueues(A, B, out);', ['Q out']), at('one empty', [['Q', 'A', []], ['Q', 'B', [3, 4]], ['Q', 'out', []]], 'mergeQueues(A, B, out);', ['Q out', 'Q A', 'Q B'])] });

AD({ id: 'sq-sortQueue', fam: 'sq-more', title: 'sortQueue(Q) — with one Stack', target: 'sortQueue', checks: { noRecursion: true, maxStacks: 1, maxQueues: 0 },
  desc: 'Sort Q ascending (front = smallest) using <b>one</b> extra <code>Stack&lt;T&gt;</code> and nothing else. Iterative.<br>Idea: keep the stack sorted with the <b>smallest on top</b>. When x does not fit, send the stack\'s smaller elements back to the queue — they will come around again.',
  stub: 'template <class T>\nvoid sortQueue(Queue<T>& Q) {\n    \n}\n',
  sol: C`template <class T>
void sortQueue(Queue<T>& Q) {
    Stack<T> S;                                  // sorted: smallest on top
    while (!Q.isEmpty()) {
        T x = Q.dequeue();
        while (!S.isEmpty() && S.peek() < x)
            Q.enqueue(S.pop());                  // smaller ones go back around
        S.push(x);
    }
    while (!S.isEmpty())
        Q.enqueue(S.pop());                      // smallest comes out first
}`,
  hints: ['Invariant: S is sorted with the smallest element on top. Then emptying S into Q gives ascending order.', 'For each x from Q: while S\'s top is smaller than x, move it back into Q. Then push x. The largest element, once pushed, never moves again — that is why it terminates.', 'T x = Q.dequeue();\nwhile (!S.isEmpty() && S.peek() < x)\n    Q.enqueue(____);\nS.push(____);'],
  tests: [at('mixed', [['Q', 'Q', [3, 1, 4, 2]]], 'sortQueue(Q);', ['Q Q']), at('reversed', [['Q', 'Q', [5, 4, 3, 2, 1]]], 'sortQueue(Q);', ['Q Q']), at('duplicates', [['Q', 'Q', [2, 1, 2, 1]]], 'sortQueue(Q);', ['Q Q']), at('empty', [['Q', 'Q', []]], 'sortQueue(Q);', ['Q Q']), at('one', [['Q', 'Q', [7]]], 'sortQueue(Q);', ['Q Q'])] });

AD({ id: 'sq-prefix', fam: 'sq-more', type: 'app', title: 'evalPrefix(expr)', target: 'evalPrefix', checks: { noRecursion: true, maxStacks: 1 },
  desc: 'Evaluate a valid <b>prefix</b> expression of single digits and <code>+ - *</code>: <code>"+2*34"</code> = 14, <code>"-52"</code> = 3. One <code>Stack&lt;int&gt;</code>, no recursion.',
  stub: 'int evalPrefix(const char* expr) {\n    \n}\n',
  sol: C`int evalPrefix(const char* expr) {
    Stack<int> s;
    int n = 0;
    while (expr[n] != '\0') n++;
    for (int i = n - 1; i >= 0; i--) {          // scan RIGHT to left
        char c = expr[i];
        if (c >= '0' && c <= '9')
            s.push(c - '0');
        else {
            int op1 = s.pop();                  // here the LEFT operand comes out first
            int op2 = s.pop();
            if (c == '+') s.push(op1 + op2);
            else if (c == '-') s.push(op1 - op2);
            else s.push(op1 * op2);
        }
    }
    return s.pop();
}`,
  hints: ['Prefix = postfix read backwards: scan from the last character to the first.', 'Find the length first. Operands are pushed; an operator pops two. Because you scan right-to-left, the FIRST pop is the LEFT operand (opposite of postfix).', 'for (int i = n - 1; i >= 0; i--) {\n    ...\n    int op1 = s.pop();\n    int op2 = s.pop();\n    if (c == \'-\') s.push(____);\n}'],
  tests: [at('+2*34', [], 'cout << evalPrefix("+2*34") << endl;', []), at('-52', [], 'cout << evalPrefix("-52") << endl;', []), at('single', [], 'cout << evalPrefix("7") << endl;', []), at('*-934', [], 'cout << evalPrefix("*-934") << endl;', []), at('-+123', [], 'cout << evalPrefix("-+123") << endl;', [])] });

const KS_H = C`#ifndef K_STACKS_H
#define K_STACKS_H
#include <iostream>
#include "StackException.h"
using namespace std;

// k stacks sharing ONE array of capacity cap. A slot is either used by some
// stack or on the free list. next[] links both kinds of chains:
//   used slot i : next[i] = index of the element BELOW it (-1 at the bottom)
//   free slot i : next[i] = next free slot (-1 at the end)
// top[s] = index of stack s's top element (-1 if empty); freeTop = first free slot (-1 if full)
class KStacks {
public:
    KStacks(int k, int cap);
    ~KStacks();
    void push(int s, int x);     // throws StackException("full")
    int pop(int s);              // throws StackException("empty")
    bool isEmpty(int s) const;
    void print(int s) const {    // GIVEN: top to bottom
        cout << "stack " << s << ":";
        for (int i = top[s]; i != -1; i = next[i]) cout << " " << items[i];
        cout << endl;
    }
private:
    int* items;
    int* next;
    int* top;
    int freeTop;
    int k, cap;
};
#endif
`;
const KS_GIVEN = '#include "KStacks.h"\n\nKStacks::KStacks(int k, int cap) : k(k), cap(cap) {\n    items = new int[cap];\n    next = new int[cap];\n    top = new int[k];\n    for (int s = 0; s < k; s++) top[s] = -1;\n    for (int i = 0; i < cap - 1; i++) next[i] = i + 1;   // all slots free: 0 -> 1 -> ... -> cap-1\n    next[cap - 1] = -1;\n    freeTop = 0;\n}\n\nKStacks::~KStacks() {\n    delete[] items;\n    delete[] next;\n    delete[] top;\n}\n\n';
IMPL({ id: 'impl-kStacks', fam: 'sq-more', style: 'exam', title: 'KStacks: k stacks in one array', target: ['push', 'pop', 'isEmpty'],
  files: [{ name: 'KStacks.cpp', starter: KS_GIVEN + 'void KStacks::push(int s, int x) {\n    // TODO\n}\n\nint KStacks::pop(int s) {\n    // TODO\n    return 0;\n}\n\nbool KStacks::isEmpty(int s) const {\n    // TODO\n    return true;\n}\n',
    solution: KS_GIVEN + C`void KStacks::push(int s, int x) {
    if (freeTop == -1)
        throw StackException("full");
    int i = freeTop;          // take the first free slot
    freeTop = next[i];
    items[i] = x;
    next[i] = top[s];         // link it above the old top
    top[s] = i;
}

int KStacks::pop(int s) {
    if (top[s] == -1)
        throw StackException("empty");
    int i = top[s];
    top[s] = next[i];         // unlink from the stack
    next[i] = freeTop;        // give the slot back to the free list
    freeTop = i;
    return items[i];
}

bool KStacks::isEmpty(int s) const {
    return top[s] == -1;
}
` },
    { name: 'KStacks.h', locked: true, src: KS_H }, { name: 'StackException.h', locked: true, src: HANDOUT_EXC }],
  desc: 'Implement <code>push</code>, <code>pop</code> and <code>isEmpty</code> for k stacks in one array. Every stack is a linked list made of <b>indices</b>: <code>next[i]</code> is the slot below i. Free slots form another linked list starting at <code>freeTop</code>. Any stack may use any slot; the array is full only when the free list is empty.',
  hints: ['This is linked-list push/pop at the front, with indices instead of pointers. push takes a node from the free list; pop returns it there.', 'push: i = freeTop; freeTop = next[i]; store x; next[i] = top[s]; top[s] = i. pop is the mirror image. Check full/empty first.', 'int i = top[s];\ntop[s] = ____;\nnext[i] = ____;\nfreeTop = ____;\nreturn items[i];'],
  tests: [
    T_('KStacks 1: three stacks', ['!KStacks t(3, 6);', 't.push(0, 1); t.push(1, 10); t.push(0, 2); t.push(2, 20); t.push(1, 11);', 't.print(0); t.print(1); t.print(2);', 'cout << t.pop(1) << " " << t.pop(0) << endl;', 't.print(0); t.print(1);'], SX),
    T_('KStacks 2: freed slots are reused', ['!KStacks t(2, 3);', 't.push(0, 1); t.push(0, 2); t.push(1, 3);', 't.push(1, 4);', 'cout << t.pop(0) << endl;', 't.push(1, 4);', 't.print(0); t.print(1);'], SX),
    T_('KStacks 3: empty', ['!KStacks t(2, 2);', 'cout << boolalpha << t.isEmpty(0) << endl;', 'cout << t.pop(1) << endl;', 't.push(1, 5);', 'cout << t.isEmpty(1) << " " << t.pop(1) << " " << t.isEmpty(1) << endl;'], SX),
  ] });
// ============================================================
//  Pointer micro-drills: the walk is given, you write only the 2-4 lines
//  between the markers. The description shows the real before/after picture.
// ============================================================
const GAP_A = '    // ▼▼▼ your lines ▼▼▼';
const GAP_B = '    // ▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲';
// body: the function with the line "@@" where the student's lines go; ans: those lines
function drillSrc(body, ans, indent) {
  const ind = indent || '    ';
  const a = GAP_A.replace(/^ {4}/, ind), b = GAP_B.replace(/^ {4}/, ind);
  return {
    stub: body.replace('@@', a + '\n' + ind + '\n' + b),
    sol: body.replace('@@', a + '\n' + ans.split('\n').map(l => ind + l).join('\n') + '\n' + b),
  };
}
const NDR = (o) => { const d = drillSrc(o.body, o.ans, o.indent); return ND(Object.assign({ type: 'drill', drill: true }, o, d)); };
const DLR = (o) => { const d = drillSrc(o.body, o.ans, o.indent); return DL(Object.assign({ type: 'drill', drill: true }, o, d)); };

FAM('drill-node', 'Micro-drills: singly linked', 'drill', 'The walking is done for you. Look at the before/after picture, then write only the lines that change the arrows.');

NDR({ id: 'drill-pushFront', fam: 'drill-node', title: 'pushFront: new node at the head', target: 'pushFront',
  desc: 'Create a node holding <code>x</code> and make it the new head. Remember: <code>Node</code> has no constructor — set data <b>and</b> next.',
  body: 'template <typename T>\nvoid pushFront(Node<T>*& head, const T& x) {\n@@\n}\n',
  ans: 'Node<T>* n = new Node<T>;\nn->data = x;\nn->next = head;\nhead = n;',
  hints: ['A new head points at the old head.', 'Allocate, fill data, link next to the old head, then move head. If you move head first, the old list is lost.', 'Node<T>* n = new Node<T>;\nn->data = x;\nn->next = ____;\nhead = ____;'],
  tests: [nt('onto three', { h: [2, 3, 4] }, 'pushFront(h, 1);', { print: ['h'] }), nt('onto empty', { h: [] }, 'pushFront(h, 9);', { print: ['h'] }), nt('twice', { h: [5] }, 'pushFront(h, 4);\npushFront(h, 3);', { print: ['h'] })] });

NDR({ id: 'drill-popFront', fam: 'drill-node', title: 'popFront: remove the head', target: 'popFront', checks: { noNew: true },
  desc: 'The list is not empty. Remove the head node (no leak) and return its value — the value is already saved in <code>v</code>.',
  body: 'template <typename T>\nT popFront(Node<T>*& head) {\n    T v = head->data;\n@@\n    return v;\n}\n',
  ans: 'Node<T>* old = head;\nhead = head->next;\ndelete old;',
  hints: ['You need a second pointer to the old head, because head is about to move.', 'Save, advance head, delete the saved node — in that order.', 'Node<T>* old = ____;\nhead = ____;\ndelete ____;'],
  tests: [nt('three', { h: [1, 2, 3] }, 'cout << popFront(h) << endl;', { print: ['h'] }), nt('last one', { h: [7] }, 'cout << popFront(h) << endl;', { print: ['h'] }), nt('two pops', { h: [1, 2, 3] }, 'cout << popFront(h);\ncout << popFront(h) << endl;', { print: ['h'] })] });

NDR({ id: 'drill-insertAfter', fam: 'drill-node', title: 'insert after node k', target: 'insertAfter',
  desc: '<code>p</code> already points to node k (0-based). Insert a new node holding <code>x</code> right after it.',
  body: 'template <typename T>\nvoid insertAfter(Node<T>* head, int k, const T& x) {\n    Node<T>* p = head;\n    for (int i = 0; i < k; i++)\n        p = p->next;\n@@\n}\n',
  ans: 'Node<T>* n = new Node<T>;\nn->data = x;\nn->next = p->next;\np->next = n;',
  hints: ['The new node must grab p\'s old next BEFORE p points to the new node.', 'n->next = p->next first, then p->next = n. The other order makes n point to itself.', 'Node<T>* n = new Node<T>;\nn->data = x;\nn->next = ____;\np->next = ____;'],
  tests: [nt('after node 1', { h: [1, 2, 4] }, 'insertAfter(h, 1, 3);', { print: ['h'] }), nt('after the last', { h: [1, 2] }, 'insertAfter(h, 1, 3);', { print: ['h'] }), nt('after the head', { h: [1, 3] }, 'insertAfter(h, 0, 2);', { print: ['h'] })] });

NDR({ id: 'drill-deleteAfter', fam: 'drill-node', title: 'delete the node after node k', target: 'deleteAfter', checks: { noNew: true },
  desc: '<code>p</code> points to node k and <code>p-&gt;next</code> exists. Remove and delete the node after p.',
  body: 'template <typename T>\nvoid deleteAfter(Node<T>* head, int k) {\n    Node<T>* p = head;\n    for (int i = 0; i < k; i++)\n        p = p->next;\n@@\n}\n',
  ans: 'Node<T>* victim = p->next;\np->next = victim->next;\ndelete victim;',
  hints: ['Name the victim before bypassing it — after the bypass nothing points to it.', 'victim = p->next; p->next = victim->next; delete victim.', 'Node<T>* victim = ____;\np->next = ____;\ndelete ____;'],
  tests: [nt('middle', { h: [1, 2, 9, 3] }, 'deleteAfter(h, 1);', { print: ['h'] }), nt('the last', { h: [1, 2, 9] }, 'deleteAfter(h, 1);', { print: ['h'] }), nt('second of two', { h: [1, 9] }, 'deleteAfter(h, 0);', { print: ['h'] })] });

NDR({ id: 'drill-splitAfter', fam: 'drill-node', title: 'cut the list after node k', target: 'splitAfter', checks: { noNew: true },
  desc: 'Cut the list into two after node k. The first part stays at <code>head</code>; store the head of the second part in <code>second</code>.',
  body: 'template <typename T>\nNode<T>* splitAfter(Node<T>* head, int k) {\n    Node<T>* p = head;\n    for (int i = 0; i < k; i++)\n        p = p->next;\n    Node<T>* second = nullptr;\n@@\n    return second;\n}\n',
  ans: 'second = p->next;\np->next = nullptr;',
  hints: ['Cutting = one arrow becomes nullptr. But save where it pointed first.', 'second = p->next; then end the first part.', 'second = ____;\np->next = ____;'],
  tests: [nt('3 + 2', { h: [1, 2, 3, 4, 5] }, 'Node<int>* s = splitAfter(h, 2);', { print: ['h', 's'] }), nt('after the last', { h: [1, 2] }, 'Node<int>* s = splitAfter(h, 1);', { print: ['h', 's'] }), nt('after the head', { h: [1, 2, 3] }, 'Node<int>* s = splitAfter(h, 0);', { print: ['h', 's'] })] });

NDR({ id: 'drill-moveToFront', fam: 'drill-node', title: 'move node k to the front', target: 'moveToFront', checks: { noNew: true, relink: true },
  desc: '<code>k &gt;= 1</code>. <code>prev</code> points to node k-1 and <code>target</code> to node k. Move target to the front by relinking.',
  body: 'template <typename T>\nvoid moveToFront(Node<T>*& head, int k) {\n    Node<T>* prev = head;\n    for (int i = 1; i < k; i++)\n        prev = prev->next;\n    Node<T>* target = prev->next;\n@@\n}\n',
  ans: 'prev->next = target->next;\ntarget->next = head;\nhead = target;',
  hints: ['Two steps: take target out (bypass it), then put it in front of the head.', 'prev->next = target->next; target->next = head; head = target.', 'prev->next = ____;\ntarget->next = ____;\nhead = ____;'],
  tests: [nt('k = 2', { h: [1, 2, 3, 4] }, 'moveToFront(h, 2);', { print: ['h'] }), nt('the last', { h: [1, 2, 3] }, 'moveToFront(h, 2);', { print: ['h'] }), nt('k = 1', { h: [1, 2] }, 'moveToFront(h, 1);', { print: ['h'] })] });

NDR({ id: 'drill-swapPair', fam: 'drill-node', title: 'swap the two nodes after prev', target: 'swapAfter', checks: { noNew: true, relink: true },
  desc: 'Swap the two nodes that follow <code>prev</code> (they exist): <code>prev→a→b→rest</code> ⇒ <code>prev→b→a→rest</code>. <code>a</code> and <code>b</code> are given.',
  body: 'template <typename T>\nvoid swapAfter(Node<T>* prev) {\n    Node<T>* a = prev->next;\n    Node<T>* b = a->next;\n@@\n}\n',
  ans: 'a->next = b->next;\nb->next = a;\nprev->next = b;',
  hints: ['Three arrows change: prev\'s, a\'s and b\'s.', 'a must grab the rest (b->next) before b->next is overwritten.', 'a->next = ____;\nb->next = ____;\nprev->next = ____;'],
  tests: [nt('middle pair', { h: [1, 2, 3, 4] }, 'swapAfter(h);', { print: ['h'] }), nt('last pair', { h: [1, 2, 3] }, 'swapAfter(h);', { print: ['h'] }), nt('pair in the middle of 5', { h: [1, 2, 3, 4, 5] }, 'swapAfter(h->next);', { print: ['h'] })] });

NDR({ id: 'drill-reverseStep', fam: 'drill-node', title: 'one step of reverse()', target: 'reverse', checks: { noNew: true, relink: true }, indent: '        ',
  desc: 'The loop is given. Write its body: one node gets its arrow flipped and the three walkers move. The picture shows the <b>first</b> iteration.',
  body: 'template <typename T>\nvoid reverse(Node<T>*& head) {\n    Node<T>* prev = nullptr;\n    Node<T>* curr = head;\n    while (curr != nullptr) {\n@@\n    }\n    head = prev;\n}\n',
  ans: 'Node<T>* nxt = curr->next;\ncurr->next = prev;\nprev = curr;\ncurr = nxt;',
  hints: ['Save, flip, advance, advance.', 'nxt = curr->next must come first: the flip overwrites curr->next.', 'Node<T>* nxt = ____;\ncurr->next = ____;\nprev = ____;\ncurr = ____;'],
  tests: [nt('four', { h: [1, 2, 3, 4] }, 'reverse(h);', { print: ['h'] }), nt('one', { h: [1] }, 'reverse(h);', { print: ['h'] }), nt('empty', { h: [] }, 'reverse(h);', { print: ['h'] })] });

FAM('drill-dll', 'Micro-drills: doubly linked', 'drill', 'Every change touches next AND prev. Count the arrows in the after-picture: insert = 4, unlink = 2.');

DLR({ id: 'drill-dllInsert', fam: 'drill-dll', title: 'insert before p (4 arrows)', target: 'drillInsertBefore',
  desc: '<code>p</code> points to the node at <code>index</code> (it is the tail dummy when <code>index == size()</code>). Insert a new node holding <code>value</code> before p. <code>DNode(d, prev, next)</code> sets the new node\'s two arrows.',
  body: 'void DList::drillInsertBefore(int index, int value)\n{\n    DNode* p = head->next;\n    for (int i = 0; i < index; i++)\n        p = p->next;\n@@\n}\n',
  ans: 'DNode* n = new DNode(value, p->prev, p);\np->prev->next = n;\np->prev = n;',
  hints: ['The new node sits between p->prev and p. Its own two arrows come from the constructor; the neighbours need two more.', 'Update p->prev->next BEFORE p->prev — otherwise p->prev is already the new node.', 'DNode* n = new DNode(value, ____, ____);\np->prev->next = ____;\np->prev = ____;'],
  tests: [dllTest('middle', [1, 3], 'drillInsertBefore(1, 2)'), dllTest('front', [2, 3], 'drillInsertBefore(0, 1)'), dllTest('back (p is tail)', [1, 2], 'drillInsertBefore(2, 3)'), dllTest('into empty', [], 'drillInsertBefore(0, 5)')] });

DLR({ id: 'drill-dllUnlink', fam: 'drill-dll', title: 'unlink and delete p (2 arrows)', target: 'drillUnlink', checks: { noNew: true },
  desc: '<code>p</code> points to the node at <code>index</code> (a real node). Remove it from both directions and delete it.',
  body: 'void DList::drillUnlink(int index)\n{\n    DNode* p = head->next;\n    for (int i = 0; i < index; i++)\n        p = p->next;\n@@\n}\n',
  ans: 'p->prev->next = p->next;\np->next->prev = p->prev;\ndelete p;',
  hints: ['The neighbours point past p in both directions. With dummies, p always has two neighbours.', 'p->prev->next = p->next; p->next->prev = p->prev; then delete p.', 'p->prev->next = ____;\np->next->prev = ____;\ndelete p;'],
  tests: [dllTest('middle', [1, 9, 2], 'drillUnlink(1)'), dllTest('first', [9, 1, 2], 'drillUnlink(0)'), dllTest('last', [1, 2, 9], 'drillUnlink(2)'), dllTest('only one', [9], 'drillUnlink(0)')] });

DLR({ id: 'drill-dllMoveBack', fam: 'drill-dll', title: 'move p to the back (6 arrows)', target: 'drillMoveToBack', checks: { noNew: true, relink: true },
  desc: 'Move the node at <code>index</code> to the back of the list (just before the tail dummy) by relinking: unlink it (2 arrows), then insert it before <code>tail</code> (4 arrows).',
  body: 'void DList::drillMoveToBack(int index)\n{\n    DNode* p = head->next;\n    for (int i = 0; i < index; i++)\n        p = p->next;\n@@\n}\n',
  ans: 'p->prev->next = p->next;\np->next->prev = p->prev;\np->prev = tail->prev;\np->next = tail;\ntail->prev->next = p;\ntail->prev = p;',
  hints: ['Unlink exactly like the unlink drill (without delete). Then insert before tail exactly like the insert drill, but p already exists.', 'After unlinking, set p\'s own arrows (p->prev = tail->prev, p->next = tail), then the neighbours (tail->prev->next = p, tail->prev = p).', 'p->prev->next = p->next;\np->next->prev = p->prev;\np->prev = ____;\np->next = ____;\ntail->prev->next = ____;\ntail->prev = ____;'],
  tests: [dllTest('first to back', [9, 1, 2], 'drillMoveToBack(0)'), dllTest('middle to back', [1, 9, 2], 'drillMoveToBack(1)'), dllTest('already last', [1, 2, 9], 'drillMoveToBack(2)')] });

// rings are intended in these questions (the visualizer must not flag them as cycles)
for (const q of BANK) if (/^impl-circ|^impl-cqueue$|^node-hasCycle$/.test(q.id)) q.circular = true;
// ============================================================
//  Sorted doubly linked list with sentinels + stop-condition drills
//  (targets: loop postconditions, sentinel invariant, coupled next/prev,
//   copy ctor vs operator=, empty / not-found guards)
// ============================================================
function dl2T(name, a, b, code) {
  let c = '    DList d;\n    DList o;\n';
  if (a.length) c += `    int x[] = {${a.join(', ')}};\n    d.build(x, ${a.length});\n`;
  if (b.length) c += `    int y[] = {${b.join(', ')}};\n    o.build(y, ${b.length});\n`;
  return { name, code: c + code };
}
FAM('dll-sorted', 'Sorted DList with sentinels', 'algo', 'Two questions every time: (1) after my loop, WHERE is the walker — on a node, or on tail/head? (2) which of next/prev did I not set yet? The dummies are never data and never deleted.');

DL({ id: 'dll-insertSorted', fam: 'dll-sorted', title: 'insertSorted(value)', target: 'insertSorted', checks: { noRecursion: true },
  desc: 'The list is sorted ascending. Insert <code>value</code> so it stays sorted; an equal value goes AFTER the existing equal ones. Walk ONCE. With the dummies there is no special case for empty / front / back — if you write one, your loop condition is wrong.<br><code>1↔3↔5</code>, insert 4 ⇒ <code>1↔3↔4↔5</code>; insert 9 ⇒ the 9 goes right before <code>tail</code>.',
  stub: 'void DList::insertSorted(int value)\n{\n    /* TODO */\n}\n',
  sol: C`void DList::insertSorted(int value)
{
    DNode* p = head->next;
    while (p != tail && p->data <= value)   // stop on the first node > value — or on tail
        p = p->next;
    DNode* n = new DNode(value, p->prev, p); // insert BEFORE p (p may be tail: that is fine)
    p->prev->next = n;
    p->prev = n;
}`,
  hints: ['Decide the postcondition first: "after the loop, p is the first node bigger than value, or tail". Then insert before p — tail is a real node object, so inserting before it needs no special case.', 'Loop: while (p != tail && p->data <= value). The <= puts equal values after the old ones. Then 4 links: n->prev, n->next (constructor), p->prev->next, p->prev — in that order.', 'DNode* p = head->next;\nwhile (p != ____ && p->data <= ____)\n    p = p->next;\nDNode* n = new DNode(value, ____, ____);\np->prev->next = ____;\np->prev = ____;'],
  tests: [dllTest('middle', [1, 3, 5], 'insertSorted(4)'), dllTest('into empty', [], 'insertSorted(7)'), dllTest('new smallest', [2, 3], 'insertSorted(1)'), dllTest('new largest (before tail)', [1, 2], 'insertSorted(9)'), dllTest('equal value', [1, 3, 3, 5], 'insertSorted(3)')] });

DL({ id: 'dll-removeFirst', fam: 'dll-sorted', title: 'removeFirst(value) → bool', target: 'removeFirst', checks: { noRecursion: true, noNew: true },
  desc: 'Remove the FIRST node holding <code>value</code> and return <code>true</code>; if there is none return <code>false</code> and change nothing. Never delete a dummy. The list is sorted, so you may stop early — but you do not have to.',
  stub: 'bool DList::removeFirst(int value)\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`bool DList::removeFirst(int value)
{
    DNode* p = head->next;
    while (p != tail && p->data != value)
        p = p->next;
    if (p == tail) return false;      // not found — p is the tail DUMMY, never delete it
    p->prev->next = p->next;
    p->next->prev = p->prev;
    delete p;
    return true;
}`,
  hints: ['After the search loop p is either the node to remove or tail. Check which BEFORE touching it.', 'while (p != tail && p->data != value) p = p->next; if (p == tail) return false; then unlink with 2 arrows and delete.', 'if (p == ____) return false;\np->prev->next = ____;\np->next->prev = ____;\ndelete p;'],
  tests: [dllTest('middle', [1, 3, 5], 'removeFirst(3)', { ret: true }), dllTest('first', [1, 3, 5], 'removeFirst(1)', { ret: true }), dllTest('last', [1, 3, 5], 'removeFirst(5)', { ret: true }), dllTest('missing', [1, 3, 5], 'removeFirst(4)', { ret: true }), dllTest('empty', [], 'removeFirst(1)', { ret: true }), dllTest('only one of two equal', [2, 2, 3], 'removeFirst(2)', { ret: true })] });

DL({ id: 'dll-removeBetween', fam: 'dll-sorted', title: 'removeBetween(lo, hi) → count', target: 'removeBetween', checks: { noRecursion: true, noNew: true },
  desc: 'Delete every node with <code>lo &lt;= data &lt;= hi</code> and return how many were removed. The list is sorted, so the victims form ONE block: find its first node, then delete while the value is still <code>&lt;= hi</code>. Do not walk past what you need.',
  stub: 'int DList::removeBetween(int lo, int hi)\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int DList::removeBetween(int lo, int hi)
{
    DNode* p = head->next;
    while (p != tail && p->data < lo)        // first node >= lo (or tail)
        p = p->next;
    int count = 0;
    while (p != tail && p->data <= hi) {     // the block to delete
        DNode* victim = p;
        p = p->next;                         // move on BEFORE deleting
        victim->prev->next = victim->next;
        victim->next->prev = victim->prev;
        delete victim;
        count++;
    }
    return count;
}`,
  hints: ['Two loops with two postconditions: (1) p on the first node >= lo, or tail; (2) delete while p is not tail and p->data <= hi.', 'In the delete loop save the node, advance p FIRST, then unlink the saved node (2 arrows) and delete it.', 'while (p != tail && p->data < ____) p = p->next;\nwhile (p != tail && p->data <= ____) {\n    DNode* victim = p;\n    p = ____;\n    victim->prev->next = ____;\n    victim->next->prev = ____;\n    delete victim;\n    count++;\n}'],
  tests: [dllTest('middle block', [1, 3, 4, 6, 8], 'removeBetween(3, 6)', { ret: true }), dllTest('from the front', [1, 2, 5], 'removeBetween(0, 2)', { ret: true }), dllTest('to the end', [1, 2, 5, 9], 'removeBetween(4, 100)', { ret: true }), dllTest('nothing in range', [1, 5], 'removeBetween(2, 4)', { ret: true }), dllTest('everything', [2, 3], 'removeBetween(1, 9)', { ret: true }), dllTest('empty', [], 'removeBetween(1, 2)', { ret: true })] });

DL({ id: 'dll-copyAssign', fam: 'dll-sorted', title: 'copy constructor + operator=', checks: { noRecursion: true },
  desc: 'Write a deep <b>copy constructor</b> and <b>operator=</b>.<br>• Copy constructor: the new object has NO dummies yet — <code>head</code>/<code>tail</code> are garbage until you create them.<br>• <code>operator=</code>: <code>this</code> already has dummies (keep them!) and maybe old nodes (delete them). Handle <code>a = a</code>. Return <code>*this</code>.',
  stub: 'DList::DList(const DList& rhs)\n{\n    /* TODO */\n}\n\nDList& DList::operator=(const DList& rhs)\n{\n    /* TODO */\n    return *this;\n}\n',
  sol: C`DList::DList(const DList& rhs)
{
    head = new DNode;                    // a brand-new object: make the dummies FIRST
    tail = new DNode;
    head->next = tail;
    tail->prev = head;
    for (DNode* p = rhs.head->next; p != rhs.tail; p = p->next) {
        DNode* n = new DNode(p->data, tail->prev, tail);   // append before tail
        tail->prev->next = n;
        tail->prev = n;
    }
}

DList& DList::operator=(const DList& rhs)
{
    if (this == &rhs) return *this;      // a = a: deleting first would destroy the source
    DNode* p = head->next;               // delete the old REAL nodes, keep the dummies
    while (p != tail) {
        DNode* n = p->next;
        delete p;
        p = n;
    }
    head->next = tail;
    tail->prev = head;
    for (DNode* q = rhs.head->next; q != rhs.tail; q = q->next) {
        DNode* n = new DNode(q->data, tail->prev, tail);
        tail->prev->next = n;
        tail->prev = n;
    }
    return *this;
}`,
  hints: ['The difference is the starting state. Copy ctor: nothing exists yet (create head+tail, link them). operator=: dummies exist and must survive; only the real nodes between them go.', 'Both then copy rhs with the same "append before tail" loop over rhs.head->next … rhs.tail. operator= first: self-check, delete old real nodes, re-link head<->tail.', 'head = new DNode; tail = new DNode;\nhead->next = ____; tail->prev = ____;\nfor (DNode* p = rhs.head->next; p != ____; p = p->next) {\n    DNode* n = new DNode(p->data, ____, ____);\n    tail->prev->next = n;\n    tail->prev = n;\n}'],
  tests: [
    dl2T('copy is deep', [1, 2, 3], [], '    DList c(d);\n    int z[] = {9};\n    d.build(z, 1);\n    cout << "d: "; d.print();\n    cout << "c: "; c.print();\n'),
    dl2T('copy of empty', [], [], '    DList c(d);\n    c.print();\n'),
    dl2T('assign to a non-empty list', [1, 2], [7, 8, 9], '    o = d;\n    int z[] = {5};\n    d.build(z, 1);\n    cout << "d: "; d.print();\n    cout << "o: "; o.print();\n'),
    dl2T('self-assignment', [4, 5], [], '    d = d;\n    d.print();\n'),
    dl2T('assign empty', [], [3, 4], '    o = d;\n    o.print();\n'),
  ] });

DL({ id: 'dll-mergeFrom', fam: 'dll-sorted', title: 'mergeFrom(other)', target: 'mergeFrom', checks: { noRecursion: true, noNew: true, relink: true },
  desc: 'Both lists are sorted. Move ALL nodes of <code>other</code> into this list so it stays sorted; on equal values this list\'s node comes first. No new nodes, no data copies. Afterwards <code>other</code> is empty (its dummies stay).<br>Because <code>other</code> is sorted too, your position in this list never has to go backwards.',
  stub: 'void DList::mergeFrom(DList& other)\n{\n    /* TODO */\n}\n',
  sol: C`void DList::mergeFrom(DList& other)
{
    DNode* p = head->next;                     // position in this list (only moves forward)
    while (other.head->next != other.tail) {
        DNode* x = other.head->next;           // detach other's first node
        other.head->next = x->next;
        x->next->prev = other.head;
        while (p != tail && p->data <= x->data) // ties: this list first
            p = p->next;
        x->prev = p->prev;                     // insert x before p
        x->next = p;
        p->prev->next = x;
        p->prev = x;
    }
}`,
  hints: ['Repeat: take other\'s first node out (2 arrows), find where it goes in this list, put it in (4 arrows).', 'Keep p between iterations: the next node of other is >= the previous one, so p only moves forward. Stop p on the first node > x->data, or on tail; insert before p.', 'DNode* x = other.head->next;\nother.head->next = ____;\nx->next->prev = ____;\nwhile (p != tail && p->data <= ____) p = p->next;\nx->prev = ____; x->next = ____;\np->prev->next = ____; p->prev = ____;'],
  tests: [
    dl2T('interleaved', [1, 4, 6], [2, 3, 7], '    d.mergeFrom(o);\n    cout << "this:  "; d.print();\n    cout << "other: "; o.print();\n'),
    dl2T('other all bigger', [1, 2], [5, 6], '    d.mergeFrom(o);\n    cout << "this:  "; d.print();\n    cout << "other: "; o.print();\n'),
    dl2T('other all smaller', [5, 6], [1, 2], '    d.mergeFrom(o);\n    d.print();\n'),
    dl2T('this empty', [], [3, 4], '    d.mergeFrom(o);\n    cout << "this:  "; d.print();\n    cout << "other: "; o.print();\n'),
    dl2T('other empty', [1, 2], [], '    d.mergeFrom(o);\n    d.print();\n'),
    dl2T('ties', [2, 2], [2], '    d.mergeFrom(o);\n    d.print();\n'),
  ] });

DL({ id: 'dll-splitAlternate', fam: 'dll-sorted', title: 'splitAlternate(a, b)', target: 'splitAlternate', checks: { noRecursion: true, relink: true },
  desc: 'Move this list\'s nodes alternately to the BACK of <code>a</code> and <code>b</code> (1st → a, 2nd → b, 3rd → a, …). Afterwards this list is empty.<br><b>Trap:</b> <code>a</code> and <code>b</code> may arrive with old nodes in them — delete those first (otherwise they leak or get mixed in). Move the nodes, do not copy them.',
  stub: 'void DList::splitAlternate(DList& a, DList& b)\n{\n    /* TODO */\n}\n',
  sol: C`void DList::splitAlternate(DList& a, DList& b)
{
    DList* out[2] = { &a, &b };
    for (int k = 0; k < 2; k++) {                // old content of a and b must go
        DList* L = out[k];
        DNode* p = L->head->next;
        while (p != L->tail) { DNode* n = p->next; delete p; p = n; }
        L->head->next = L->tail;
        L->tail->prev = L->head;
    }
    int turn = 0;
    while (head->next != tail) {
        DNode* x = head->next;                   // detach this list's first node
        head->next = x->next;
        x->next->prev = head;
        DList* L = out[turn];                    // append x before L's tail dummy
        x->prev = L->tail->prev;
        x->next = L->tail;
        L->tail->prev->next = x;
        L->tail->prev = x;
        turn = 1 - turn;
    }
}`,
  hints: ['Two jobs: (1) empty a and b (delete their real nodes, re-link their dummies); (2) repeatedly detach this list\'s first node and append it before the tail dummy of a or b.', '"Append before tail" for list L: x->prev = L.tail->prev; x->next = L.tail; L.tail->prev->next = x; L.tail->prev = x. Alternate with a flag.', 'DNode* x = head->next;\nhead->next = ____;\nx->next->prev = ____;\nx->prev = a.tail->prev;\nx->next = ____;\na.tail->prev->next = ____;\na.tail->prev = ____;'],
  tests: [
    { name: 'five into empty lists', code: '    DList d, a, b;\n    int x[] = {1, 2, 3, 4, 5};\n    d.build(x, 5);\n    d.splitAlternate(a, b);\n    cout << "a: "; a.print();\n    cout << "b: "; b.print();\n    cout << "this: "; d.print();\n' },
    { name: 'a and b not empty (old nodes must go)', code: '    DList d, a, b;\n    int x[] = {1, 2, 3, 4};\n    int y[] = {8, 9};\n    d.build(x, 4);\n    a.build(y, 2);\n    b.build(y, 1);\n    d.splitAlternate(a, b);\n    cout << "a: "; a.print();\n    cout << "b: "; b.print();\n' },
    { name: 'one node', code: '    DList d, a, b;\n    int x[] = {7};\n    d.build(x, 1);\n    d.splitAlternate(a, b);\n    cout << "a: "; a.print();\n    cout << "b: "; b.print();\n' },
    { name: 'empty', code: '    DList d, a, b;\n    d.splitAlternate(a, b);\n    cout << "a: "; a.print();\n    cout << "b: "; b.print();\n' },
    { name: 'one node, b had old nodes', code: '    DList d, a, b;\n    int x[] = {7};\n    int y[] = {8, 9};\n    d.build(x, 1);\n    b.build(y, 2);\n    d.splitAlternate(a, b);\n    cout << "a: "; a.print();\n    cout << "b: "; b.print();\n' },
  ] });

// ---------- stop-condition drills: everything is given except the while condition ----------
FAM('drill-cond', 'Micro-drills: stop conditions', 'drill', 'Only the loop condition is yours. Read the comment on the while line: it says where the walker must be when the loop ENDS. Write the condition that stops exactly there — and never steps onto NULL.');
const COND = '// ◀ stop condition';
function condSrc(body, cond) { return { stub: body.replace('@@', '/* your condition */'), sol: body.replace('@@', cond) }; }
const NDC = o => { const d = condSrc(o.body, o.cond); return ND(Object.assign({ type: 'drill', drill: true, drillCond: true }, o, d)); };
const DLC = o => { const d = condSrc(o.body, o.cond); return DL(Object.assign({ type: 'drill', drill: true, drillCond: true }, o, d)); };

NDC({ id: 'cond-append', fam: 'drill-cond', title: 'walk to the LAST node', target: 'append',
  desc: 'Append <code>x</code> at the end. The empty case is handled. Your condition must leave <code>p</code> on the LAST node (the one whose next is NULL).',
  body: 'template <typename T>\nvoid append(Node<T>*& head, const T& x) {\n    Node<T>* n = new Node<T>;\n    n->data = x;\n    n->next = nullptr;\n    if (head == nullptr) { head = n; return; }\n    Node<T>* p = head;\n    while (@@)   ' + COND + ': p ends on the LAST node\n        p = p->next;\n    p->next = n;\n}\n',
  cond: 'p->next != nullptr',
  hints: ['"Stop ON the last node" means: keep going while there IS a next node.', 'p != nullptr would walk one step too far (p ends NULL).', 'while (p->____ != nullptr)'],
  tests: [nt('three', { h: [1, 2, 3] }, 'append(h, 4);', { print: ['h'] }), nt('one', { h: [5] }, 'append(h, 6);', { print: ['h'] }), nt('empty', { h: [] }, 'append(h, 1);', { print: ['h'] })] });

NDC({ id: 'cond-secondLast', fam: 'drill-cond', title: 'stop on the SECOND-TO-LAST node', target: 'deleteLast', checks: { noNew: true },
  desc: 'Delete the last node. Lists of size 0 and 1 are handled. Your condition must leave <code>p</code> on the node BEFORE the last one.',
  body: 'template <typename T>\nvoid deleteLast(Node<T>*& head) {\n    if (head == nullptr) return;\n    if (head->next == nullptr) { delete head; head = nullptr; return; }\n    Node<T>* p = head;\n    while (@@)   ' + COND + ': p ends on the SECOND-TO-LAST node\n        p = p->next;\n    delete p->next;\n    p->next = nullptr;\n}\n',
  cond: 'p->next->next != nullptr',
  hints: ['Second-to-last = the node whose NEXT is the last node = whose next->next is NULL.', 'Keep walking while p->next->next exists. (Safe: the size-1 case was handled above, so p->next is never NULL here.)', 'while (p->next->____ != nullptr)'],
  tests: [nt('three', { h: [1, 2, 3] }, 'deleteLast(h);', { print: ['h'] }), nt('two', { h: [1, 2] }, 'deleteLast(h);', { print: ['h'] }), nt('one', { h: [7] }, 'deleteLast(h);', { print: ['h'] }), nt('five', { h: [1, 2, 3, 4, 5] }, 'deleteLast(h);', { print: ['h'] })] });

NDC({ id: 'cond-sortedSingly', fam: 'drill-cond', title: 'sorted insert: stop one BEFORE', target: 'insertSorted',
  desc: 'Insert into a sorted singly linked list (front case handled). Your condition must leave <code>p</code> on the LAST node whose data is <code>&lt;= x</code> — x goes right after it. Watch the largest value: it goes after the last node.',
  body: 'template <typename T>\nvoid insertSorted(Node<T>*& head, const T& x) {\n    Node<T>* n = new Node<T>;\n    n->data = x;\n    if (head == nullptr || x < head->data) { n->next = head; head = n; return; }\n    Node<T>* p = head;\n    while (@@)   ' + COND + ': p ends on the last node with data <= x\n        p = p->next;\n    n->next = p->next;\n    p->next = n;\n}\n',
  cond: 'p->next != nullptr && p->next->data <= x',
  hints: ['You must stop BEFORE the first node > x, so look one node ahead: p->next.', 'Two parts: the next node must exist, and it must still be <= x. NULL check FIRST (left side of &&).', 'while (p->next != nullptr && p->next->data <= ____)'],
  tests: [nt('middle', { h: [1, 3, 5] }, 'insertSorted(h, 4);', { print: ['h'] }), nt('largest', { h: [1, 3] }, 'insertSorted(h, 9);', { print: ['h'] }), nt('equal', { h: [1, 3, 5] }, 'insertSorted(h, 3);', { print: ['h'] }), nt('front (given)', { h: [4, 5] }, 'insertSorted(h, 1);', { print: ['h'] })] });

NDC({ id: 'cond-findWithPrev', fam: 'drill-cond', title: 'search with prev/cur', target: 'deleteFirst', checks: { noNew: true },
  desc: 'Delete the first node holding <code>x</code>. Your condition must leave <code>cur</code> ON the first node with x — or NULL if there is none (prev follows one behind).',
  body: 'template <typename T>\nvoid deleteFirst(Node<T>*& head, const T& x) {\n    Node<T>* prev = nullptr;\n    Node<T>* cur = head;\n    while (@@) {   ' + COND + ': cur ends on the first x, or nullptr\n        prev = cur;\n        cur = cur->next;\n    }\n    if (cur == nullptr) return;\n    if (prev == nullptr) head = cur->next;\n    else prev->next = cur->next;\n    delete cur;\n}\n',
  cond: 'cur != nullptr && cur->data != x',
  hints: ['Keep going while there is a node AND it is not the one you want.', 'cur != nullptr must be checked before cur->data.', 'while (cur != nullptr && cur->data ____ x)'],
  tests: [nt('middle', { h: [1, 2, 3] }, 'deleteFirst(h, 2);', { print: ['h'] }), nt('front', { h: [1, 2, 3] }, 'deleteFirst(h, 1);', { print: ['h'] }), nt('last', { h: [1, 2, 3] }, 'deleteFirst(h, 3);', { print: ['h'] }), nt('missing', { h: [1, 2] }, 'deleteFirst(h, 9);', { print: ['h'] }), nt('empty', { h: [] }, 'deleteFirst(h, 1);', { print: ['h'] })] });

DLC({ id: 'cond-dllSorted', fam: 'drill-cond', title: 'DList: stop on the first bigger node (or tail)', target: 'drillInsertSorted',
  desc: 'Sorted DList with dummies. Your condition must leave <code>p</code> on the FIRST node with data &gt; value — or on <code>tail</code> if there is none. The insertion before p is given (it works even when p is tail).',
  body: 'void DList::drillInsertSorted(int value)\n{\n    DNode* p = head->next;\n    while (@@)   ' + COND + ': p ends on the first node > value, or on tail\n        p = p->next;\n    DNode* n = new DNode(value, p->prev, p);\n    p->prev->next = n;\n    p->prev = n;\n}\n',
  cond: 'p != tail && p->data <= value',
  hints: ['With dummies the walk ends at tail, not at NULL.', 'Keep going while p is a real node and its value is still <= value. Comparing tail->data would compare a dummy.', 'while (p != ____ && p->data <= value)'],
  tests: [dllTest('middle', [1, 3, 5], 'drillInsertSorted(4)'), dllTest('largest', [1, 3], 'drillInsertSorted(9)'), dllTest('empty', [], 'drillInsertSorted(2)'), dllTest('smallest', [3, 4], 'drillInsertSorted(1)')] });

DLC({ id: 'cond-dllBackward', fam: 'drill-cond', title: 'DList: walk BACKWARD to the last node <= value', target: 'drillInsertSortedBack',
  desc: 'Same insert, but walking backward from the end. Your condition must leave <code>p</code> on the LAST node with data &lt;= value — or on <code>head</code> if there is none. The insertion after p is given.',
  body: 'void DList::drillInsertSortedBack(int value)\n{\n    DNode* p = tail->prev;\n    while (@@)   ' + COND + ': p ends on the last node <= value, or on head\n        p = p->prev;\n    DNode* n = new DNode(value, p, p->next);\n    p->next->prev = n;\n    p->next = n;\n}\n',
  cond: 'p != head && p->data > value',
  hints: ['Walking backward, the dummy you can run into is head.', 'Keep going while p is a real node and its value is still too big (> value).', 'while (p != ____ && p->data > value)'],
  tests: [dllTest('middle', [1, 3, 5], 'drillInsertSortedBack(4)'), dllTest('smallest', [2, 3], 'drillInsertSortedBack(1)'), dllTest('largest', [1, 2], 'drillInsertSortedBack(8)'), dllTest('empty', [], 'drillInsertSortedBack(5)'), dllTest('equal goes after', [1, 3, 5], 'drillInsertSortedBack(3)')] });

DLC({ id: 'cond-dllRemoveLastLess', fam: 'drill-cond', title: 'DList: the LAST node < x (or not found)', target: 'drillRemoveLastLess', checks: { noNew: true },
  desc: 'Remove the LAST node whose data is &lt; x; return false if there is none. Your condition must leave <code>p</code> on that node — or on <code>head</code> when there is none. The not-found check and the removal are given.',
  body: 'bool DList::drillRemoveLastLess(int x)\n{\n    DNode* p = tail->prev;\n    while (@@)   ' + COND + ': p ends on the last node < x, or on head\n        p = p->prev;\n    if (p == head) return false;\n    p->prev->next = p->next;\n    p->next->prev = p->prev;\n    delete p;\n    return true;\n}\n',
  cond: 'p != head && p->data >= x',
  hints: ['From the back, skip every node that is NOT < x.', 'Not < x means >= x. And never pass head.', 'while (p != head && p->data ____ x)'],
  tests: [dllTest('middle', [1, 3, 5, 7], 'drillRemoveLastLess(6)', { ret: true }), dllTest('none smaller', [3, 4], 'drillRemoveLastLess(3)', { ret: true }), dllTest('all smaller', [1, 2], 'drillRemoveLastLess(100)', { ret: true }), dllTest('empty', [], 'drillRemoveLastLess(5)', { ret: true })] });
// ============================================================
//  Question bank — applications (stack / queue as a tool)
// ============================================================
const APP = (o) => Q(Object.assign({ type: 'app', support: 'adt' }, o));
function appFiles(name, header, stub, sol, hname) {
  const inc = '#include <iostream>\n#include <string>\n#include "Stack.h"\n#include "Queue.h"\n' + (hname ? `#include "${hname}"\n` : '') + 'using namespace std;\n\n';
  const f = [{ name, starter: inc + stub, solution: inc + sol + '\n' }];
  if (hname) f.push({ name: hname, locked: true, src: header });
  return f.concat([{ name: 'Stack.h', locked: true, noload: true, src: STACK_IF }, { name: 'Queue.h', locked: true, noload: true, src: QUEUE_IF }]);
}
function rawT(name, body) { return { name, code: body.split('\n').map(l => '    ' + l).join('\n') + '\n' }; }

FAM('app-queue', 'Queues in simulations', 'app', 'FIFO order models waiting lines, time slices and sliding windows.');
const JOB_H = C`#ifndef JOB_H
#define JOB_H
struct Job {
    int id;
    int remaining;          // time units of work left
};
inline Job makeJob(int id, int remaining) { Job j; j.id = id; j.remaining = remaining; return j; }
#endif
`;
APP({ id: 'app-roundRobin', fam: 'app-queue', style: 'exam', title: 'roundRobin(jobs, quantum)', target: 'roundRobin', checks: { noRecursion: true },
  files: appFiles('scheduler.cpp', JOB_H, 'void roundRobin(Queue<Job>& jobs, int quantum) {\n    \n}\n', C`void roundRobin(Queue<Job>& jobs, int quantum) {
    int time = 0;
    while (!jobs.isEmpty()) {
        Job j = jobs.dequeue();
        int run = j.remaining < quantum ? j.remaining : quantum;
        time += run;
        j.remaining -= run;
        if (j.remaining == 0)
            cout << "t=" << time << ": job " << j.id << " done" << endl;
        else
            jobs.enqueue(j);           // back of the line
    }
}`, 'Job.h'),
  desc: 'A CPU runs jobs in round-robin order. Repeatedly take the job at the front, run it for <code>min(quantum, remaining)</code> time units (time starts at 0), and if it still has work left put it back at the end of the queue. When a job finishes print <code>t=&lt;time&gt;: job &lt;id&gt; done</code>. The queue ends empty.',
  hints: ['A queue IS the round-robin order: dequeue = next turn, enqueue = go to the back.', 'Keep a clock. Each turn: run = min(quantum, remaining); time += run; remaining -= run; finished → print, otherwise enqueue the updated copy.', 'Job j = jobs.dequeue();\nint run = j.remaining < quantum ? j.remaining : quantum;\ntime += run; j.remaining -= run;\nif (j.remaining == 0) cout << ...;\nelse jobs.enqueue(____);'],
  tests: [rawT('three jobs, q=2', 'Queue<Job> q;\nq.enqueue(makeJob(1, 5)); q.enqueue(makeJob(2, 2)); q.enqueue(makeJob(3, 3));\nroundRobin(q, 2);\ncout << boolalpha << q.isEmpty() << endl;'), rawT('quantum larger than all', 'Queue<Job> q;\nq.enqueue(makeJob(7, 1)); q.enqueue(makeJob(8, 4));\nroundRobin(q, 10);'), rawT('no jobs', 'Queue<Job> q;\nroundRobin(q, 3);\ncout << "idle" << endl;')] });
const RC_H = C`#ifndef RECENT_COUNTER_H
#define RECENT_COUNTER_H
#include "Queue.h"
// Counts requests in the last 3000 ms: ping(t) returns how many pings happened in [t-3000, t].
// Calls arrive with strictly increasing t.
class RecentCounter {
public:
    int ping(int t);
private:
    Queue<int> times;
    int count = 0;           // number of elements currently in 'times' (Queue has no size())
};
#endif
`;
APP({ id: 'app-recentCounter', fam: 'app-queue', style: 'exam', title: 'RecentCounter (sliding window)', target: 'ping', checks: { noRecursion: true },
  files: appFiles('RecentCounter.cpp', RC_H, 'int RecentCounter::ping(int t) {\n    \n}\n', C`int RecentCounter::ping(int t) {
    times.enqueue(t);
    count++;
    while (times.peek() < t - 3000) {   // drop pings that left the window
        times.dequeue();
        count--;
    }
    return count;
}`, 'RecentCounter.h'),
  desc: '<code>ping(t)</code> records a request at time t and returns the number of requests in the window <code>[t-3000, t]</code>. Times are strictly increasing. Each ping must be amortised O(1): old pings leave from the front of the queue.',
  hints: ['A sliding window over increasing timestamps: new times enter at the back, expired times leave at the front.', 'enqueue t, then dequeue while the front is older than t-3000. Track the size yourself (count).', 'times.enqueue(t); count++;\nwhile (times.peek() < ____) { times.dequeue(); count--; }\nreturn count;'],
  tests: [rawT('classic', 'RecentCounter rc;\ncout << rc.ping(1) << " " << rc.ping(100) << " " << rc.ping(3001) << " " << rc.ping(3002) << endl;'), rawT('far apart', 'RecentCounter rc;\ncout << rc.ping(10) << " " << rc.ping(5000) << " " << rc.ping(8001) << " " << rc.ping(8002) << endl;')] });
APP({ id: 'app-josephusQueue', fam: 'app-queue', style: 'exam', title: 'josephus(n, k) with a Queue', target: 'josephus', checks: { noRecursion: true, maxQueues: 1, maxStacks: 0 },
  files: appFiles('josephus.cpp', '', 'int josephus(int n, int k) {\n    \n}\n', C`int josephus(int n, int k) {
    Queue<int> q;
    for (int i = 1; i <= n; i++)
        q.enqueue(i);
    int left = n;
    while (left > 1) {
        for (int i = 1; i < k; i++)
            q.enqueue(q.dequeue());    // k-1 people survive this count
        cout << q.dequeue() << " ";    // the k-th is out
        left--;
    }
    cout << endl;
    return q.dequeue();
}`),
  desc: 'People 1..n stand in a circle. Counting starts at person 1; every k-th person is eliminated (print their number followed by a space). After the last elimination print a newline and return the survivor. Use one <code>Queue&lt;int&gt;</code>; there is no size(), so count the people yourself.<br>n=7, k=3 prints <code>3 6 2 7 5 1</code> and returns 4.',
  hints: ['Rotating a queue simulates walking around the circle.', 'Each round: move k-1 people from the front to the back, then dequeue (eliminate) the next one. Stop when one person remains.', 'for (int i = 1; i < k; i++) q.enqueue(q.dequeue());\ncout << q.dequeue() << " ";\nleft--;'],
  tests: [rawT('n=7, k=3', 'cout << "survivor: " << josephus(7, 3) << endl;'), rawT('n=5, k=2', 'cout << "survivor: " << josephus(5, 2) << endl;'), rawT('n=1', 'cout << "survivor: " << josephus(1, 4) << endl;'), rawT('k=1', 'cout << "survivor: " << josephus(4, 1) << endl;')] });

FAM('app-stack', 'Stacks as history', 'app', 'Back/forward, undo/redo, and monotonic stacks.');
const BH_H = C`#ifndef BROWSER_HISTORY_H
#define BROWSER_HISTORY_H
#include <string>
#include "Stack.h"
using namespace std;

class BrowserHistory {
public:
    BrowserHistory(const string& homepage) : current(homepage) {}
    void visit(const string& url);   // clears the forward history
    string back();                   // go back one page if possible; return the current page
    string forward();                // go forward one page if possible; return the current page
    string getCurrent() const { return current; }
private:
    Stack<string> backPages;
    Stack<string> forwardPages;
    string current;
};
#endif
`;
APP({ id: 'app-browser', fam: 'app-stack', style: 'hw', title: 'BrowserHistory (back / forward)', target: ['visit', 'back', 'forward'], checks: { noRecursion: true },
  files: appFiles('BrowserHistory.cpp', BH_H, 'void BrowserHistory::visit(const string& url) {\n    \n}\n\nstring BrowserHistory::back() {\n    \n}\n\nstring BrowserHistory::forward() {\n    \n}\n', C`void BrowserHistory::visit(const string& url) {
    backPages.push(current);
    current = url;
    while (!forwardPages.isEmpty())    // a new visit kills the forward history
        forwardPages.pop();
}

string BrowserHistory::back() {
    if (!backPages.isEmpty()) {
        forwardPages.push(current);
        current = backPages.pop();
    }
    return current;
}

string BrowserHistory::forward() {
    if (!forwardPages.isEmpty()) {
        backPages.push(current);
        current = forwardPages.pop();
    }
    return current;
}`, 'BrowserHistory.h'),
  desc: 'Implement a browser history with two stacks. <code>visit</code> moves the current page to the back stack and clears the forward stack. <code>back</code>/<code>forward</code> move one page if possible (otherwise stay) and return the current page.',
  hints: ['The current page is not on either stack; it moves onto one when you leave it.', 'back: push current onto forward, pop back into current. forward is the mirror image. visit: push current onto back, set current, empty forward.', 'if (!backPages.isEmpty()) {\n    forwardPages.push(current);\n    current = ____;\n}\nreturn current;'],
  tests: [rawT('back and forward', 'BrowserHistory b("home");\nb.visit("a"); b.visit("b"); b.visit("c");\ncout << b.back() << " " << b.back() << " " << b.forward() << endl;\nb.visit("d");\ncout << b.forward() << " " << b.back() << " " << b.back() << " " << b.back() << " " << b.back() << endl;'), rawT('nothing to go to', 'BrowserHistory b("home");\ncout << b.back() << " " << b.forward() << " " << b.getCurrent() << endl;')] });
const TE_H = C`#ifndef TEXT_EDITOR_H
#define TEXT_EDITOR_H
#include <string>
#include "Stack.h"
using namespace std;

// Every type() is one undoable step. undo()/redo() do nothing when there is nothing to undo/redo.
// A new type() after an undo clears the redo history.
class TextEditor {
public:
    void type(const string& s);      // append s to the text
    void undo();
    void redo();
    string getText() const { return text; }
private:
    string text;
    Stack<string> undoStack;         // earlier versions of text
    Stack<string> redoStack;         // versions that were undone
};
#endif
`;
APP({ id: 'app-editor', fam: 'app-stack', style: 'hw', title: 'TextEditor (undo / redo)', target: ['type', 'undo', 'redo'], checks: { noRecursion: true },
  files: appFiles('TextEditor.cpp', TE_H, 'void TextEditor::type(const string& s) {\n    \n}\n\nvoid TextEditor::undo() {\n    \n}\n\nvoid TextEditor::redo() {\n    \n}\n', C`void TextEditor::type(const string& s) {
    undoStack.push(text);          // remember the version before this step
    text = text + s;
    while (!redoStack.isEmpty())
        redoStack.pop();
}

void TextEditor::undo() {
    if (undoStack.isEmpty()) return;
    redoStack.push(text);
    text = undoStack.pop();
}

void TextEditor::redo() {
    if (redoStack.isEmpty()) return;
    undoStack.push(text);
    text = redoStack.pop();
}`, 'TextEditor.h'),
  desc: 'Store <b>whole versions</b> of the text on the stacks (simple and exam-friendly). <code>type</code> saves the old version for undo and clears redo; <code>undo</code>/<code>redo</code> move the current version between the stacks.',
  hints: ['Same two-stack shape as the browser history: the current text is outside both stacks.', 'undo: push current onto redo, pop undo into current. redo: mirror. type: push current onto undo, change the text, clear redo.', 'void TextEditor::undo() {\n    if (undoStack.isEmpty()) return;\n    redoStack.push(text);\n    text = ____;\n}'],
  tests: [rawT('undo / redo', 'TextEditor e;\ne.type("ab"); e.type("cd"); e.type("e");\ne.undo(); cout << e.getText() << endl;\ne.undo(); cout << e.getText() << endl;\ne.redo(); cout << e.getText() << endl;\ne.type("X"); e.redo(); cout << e.getText() << endl;\ne.undo(); e.undo(); e.undo(); e.undo(); cout << "[" << e.getText() << "]" << endl;'), rawT('nothing to undo', 'TextEditor e;\ne.undo(); e.redo();\ncout << "[" << e.getText() << "]" << endl;')] });
APP({ id: 'app-nextGreater', fam: 'app-stack', style: 'exam', title: 'nextGreater(a, n, out)', target: 'nextGreater', checks: { noRecursion: true, maxStacks: 1 },
  files: appFiles('nextGreater.cpp', '', '// out[i] = first element to the right of a[i] that is greater, or -1\nvoid nextGreater(const int a[], int n, int out[]) {\n    \n}\n', C`// out[i] = first element to the right of a[i] that is greater, or -1
void nextGreater(const int a[], int n, int out[]) {
    Stack<int> s;                       // indices still waiting for an answer
    for (int i = 0; i < n; i++) {
        while (!s.isEmpty() && a[s.peek()] < a[i])
            out[s.pop()] = a[i];        // a[i] answers everyone smaller below it
        s.push(i);
    }
    while (!s.isEmpty())
        out[s.pop()] = -1;              // nobody greater to the right
}`),
  desc: 'For each element find the first element to its right that is strictly greater (or -1). Required: <b>O(n)</b> with one <code>Stack&lt;int&gt;</code> (the O(n²) double loop gets no credit).<br><code>[4 5 2 25]</code> ⇒ <code>[5 25 25 -1]</code>',
  hints: ['Monotonic stack: keep the indices whose answer is still unknown; their values are decreasing from bottom to top.', 'When a[i] arrives, it is the answer for every waiting index with a smaller value — pop them and fill out[]. Then push i. Whatever remains at the end gets -1.', 'while (!s.isEmpty() && a[s.peek()] < a[i])\n    out[s.pop()] = ____;\ns.push(i);'],
  tests: [rawT('[4 5 2 25]', 'int a[] = {4, 5, 2, 25}; int o[4];\nnextGreater(a, 4, o);\nfor (int i = 0; i < 4; i++) cout << o[i] << " ";\ncout << endl;'), rawT('decreasing', 'int a[] = {9, 7, 5}; int o[3];\nnextGreater(a, 3, o);\nfor (int i = 0; i < 3; i++) cout << o[i] << " ";\ncout << endl;'), rawT('mixed', 'int a[] = {2, 7, 3, 5, 4, 6, 8}; int o[7];\nnextGreater(a, 7, o);\nfor (int i = 0; i < 7; i++) cout << o[i] << " ";\ncout << endl;'), rawT('duplicates', 'int a[] = {3, 3, 1, 3, 5}; int o[5];\nnextGreater(a, 5, o);\nfor (int i = 0; i < 5; i++) cout << o[i] << " ";\ncout << endl;')] });
APP({ id: 'app-stockSpan', fam: 'app-stack', style: 'exam', title: 'stockSpan(price, n, span)', target: 'stockSpan', checks: { noRecursion: true, maxStacks: 1 },
  files: appFiles('stockSpan.cpp', '', '// span[i] = number of consecutive days up to and including day i with price <= price[i]\nvoid stockSpan(const int price[], int n, int span[]) {\n    \n}\n', C`// span[i] = number of consecutive days up to and including day i with price <= price[i]
void stockSpan(const int price[], int n, int span[]) {
    Stack<int> s;                        // indices of days with a higher price, increasing
    for (int i = 0; i < n; i++) {
        while (!s.isEmpty() && price[s.peek()] <= price[i])
            s.pop();
        span[i] = s.isEmpty() ? i + 1 : i - s.peek();
        s.push(i);
    }
}`),
  desc: 'The span of day i is the number of consecutive days ending at day i whose price is <code>&lt;= price[i]</code>. O(n) with one <code>Stack&lt;int&gt;</code> of indices.<br><code>[100 80 60 70 60 75 85]</code> ⇒ <code>[1 1 1 2 1 4 6]</code>',
  hints: ['Look back for the previous day with a HIGHER price; the span is the distance to it.', 'Pop every index whose price is <= today\'s (they can never be the answer again). If the stack is empty the span is i+1, else i - s.peek(). Push i.', 'while (!s.isEmpty() && price[s.peek()] <= price[i]) s.pop();\nspan[i] = s.isEmpty() ? ____ : ____;\ns.push(i);'],
  tests: [rawT('classic', 'int p[] = {100, 80, 60, 70, 60, 75, 85}; int sp[7];\nstockSpan(p, 7, sp);\nfor (int i = 0; i < 7; i++) cout << sp[i] << " ";\ncout << endl;'), rawT('increasing', 'int p[] = {1, 2, 3}; int sp[3];\nstockSpan(p, 3, sp);\nfor (int i = 0; i < 3; i++) cout << sp[i] << " ";\ncout << endl;')] });

// ---- every header gets an include guard (the tester #includes them) ----
(function addGuards() {
  for (const q of BANK) for (const f of q.files) {
    if (!/\.h$/.test(f.name) || f.noload) continue;
    const g = f.name.toUpperCase().replace(/[^A-Z0-9]/g, '_') + '_GUARD';
    const wrap = s => (s && !/^\s*#ifndef/.test(s)) ? `#ifndef ${g}\n#define ${g}\n\n${s}\n#endif\n` : s;
    if (f.locked) f.src = wrap(f.src); else { f.starter = wrap(f.starter); f.solution = wrap(f.solution); }
  }
})();

// ---- split families so that "twisted siblings" really share a pattern ----
(function splitFamilies() {
  const add = (after, id, title, type, blurb, ids) => {
    const i = FAMILIES.findIndex(f => f.id === after);
    FAMILIES.splice(i + 1, 0, { id, title, type, blurb });
    for (const q of BANK) if (ids.includes(q.id)) q.fam = id;
  };
  FAMILIES.find(f => f.id === 'impl-array').title = 'Array-based stacks';
  FAMILIES.find(f => f.id === 'impl-array').blurb = 'top is an index; resizing and the rule of three for the dynamic array.';
  add('impl-array', 'impl-aqueue', 'Array-based circular queues', 'impl', 'front / back / count with modulo arithmetic; the full/empty problem; resizing a wrapped ring.', ['impl-aqueue-count', 'impl-aqueue-slot', 'impl-aqueue-resize']);
  FAMILIES.find(f => f.id === 'impl-linked').title = 'Linked stack';
  add('impl-linked', 'impl-lqueue', 'Linked queues', 'impl', 'Insert at the back, remove at the front: empty and one-element cases, or a single back pointer on a ring.', ['impl-lqueue', 'impl-cqueue']);
  FAMILIES.find(f => f.id === 'impl-comp').title = 'One ADT built from another';
  FAMILIES.find(f => f.id === 'impl-comp').blurb = 'Two stacks make a queue, two queues make a stack, a second stack tracks the minimum.';
  add('impl-comp', 'impl-comp2', 'Composite structures', 'impl', 'An array of queues with its own counters; a priority queue kept as a sorted linked list.', ['comp-loadBalancer', 'comp-pq']);
  FAMILIES.find(f => f.id === 'app-stack').title = 'Stacks as history';
  FAMILIES.find(f => f.id === 'app-stack').blurb = 'Back/forward and undo/redo: two stacks, the current state lives outside both.';
  add('app-stack', 'app-mono', 'Monotonic stacks', 'app', 'Keep indices whose answer is still unknown; each element is pushed and popped once, so O(n).', ['app-nextGreater', 'app-stockSpan']);
  // keep BANK order consistent with families (base question first)
})();
// ============================================================
//  Binary trees: BinTree (any shape) and SortedTree (search tree)
//  Each public method calls a private recursive helper that takes a node: f() { return f(root); }
// ============================================================
const TNODE_H = C`#ifndef TREENODE_H
#define TREENODE_H

// One node of a binary tree of ints. A missing child is nullptr.
struct TreeNode {
    int data;
    TreeNode* left;
    TreeNode* right;

    TreeNode(int value = 0, TreeNode* l = nullptr, TreeNode* r = nullptr)
        : data(value), left(l), right(r) {}
};

#endif
`;

const BTREE_H = C`#ifndef BINTREE_H
#define BINTREE_H
#include <iostream>
#include <string>
#include <climits>
#include <list>
#include <stack>
#include <queue>
#include "TreeNode.h"
using namespace std;

// A binary tree of ints with any shape (it is NOT kept sorted).
// Tests build it from an array in level order: the children of a[i] are a[2i+1] and a[2i+2],
// and -1 marks a missing node.
class BinTree {
public:
    BinTree(TreeNode *r = nullptr);
    BinTree(const int *arr, int length);
    BinTree(const BinTree& other);           // exercise: deep copy
    ~BinTree();

    // provided
    void printInOrder() const;               // values separated by " ", then endl
    void printSideways() const;              // root on the left, right subtree above, 4 spaces per level

    // ---- recursive exercises ----
    int countLeaves() const;
    int sumValues() const;
    int getMax() const;                      // tree is not empty
    int height() const;                      // empty: -1, one node: 0
    int countAtDepth(int k) const;           // the root is at depth 0
    bool isFull() const;                     // each node has 0 or 2 children; empty tree: true
    void mirror();
    void pruneLeaves();
    bool equals(const BinTree& other) const;
    bool hasPathSum(int target) const;       // a root-to-leaf path adds up to target; empty tree: false
    bool isBST() const;                      // strictly left < node < right for every subtree
    void printLevel(int k) const;            // the values at depth k, left to right, then endl
    int countLeftChildren() const;           // nodes that hang on the left of their parent
    int levelWeightedSum() const;            // sum of data * level, the root is level 1
    int countEvenInner() const;              // nodes with at least one child and an even value
    void printLeaves() const;                // leaves left to right, then endl
    string toString() const;                 // "empty", "7", "(7, 3, empty)" ...
    void printPreorder() const;
    void printPostorder() const;
    void printLevelOrder() const;
    bool isBalanced() const;                 // heights of the two subtrees differ by at most 1, at every node
    bool isComplete() const;                 // every level full except the last, which fills from the left
    void collapseSingles();                  // every node with exactly one child is replaced by that child
    void fillToLevel(int n);                 // add -1 nodes until levels 1..n are full
    void prunePathSum(int max);              // cut subtrees so no root-to-node sum is above max
    int diameter() const;                    // edges on the longest path between two nodes

    // ---- iterative exercises (std::stack / std::queue, no recursion) ----
    void printInOrderIterative() const;
    void printPreorderIterative() const;
    void printPostorderIterative() const;
    void printLevels() const;                // one line per level
    int maxWidth() const;                    // the most nodes on one level; empty: 0
    void printZigzag() const;                // level 0 left to right, level 1 right to left, ...
    void printRightView() const;             // last node of each level
    int minDepth() const;                    // nodes on the shortest root-to-leaf path; empty: 0
    bool isCompleteIterative() const;
    int countLeavesIterative() const;

    // ---- harder exercises ----
    int maxPathSum() const;                  // largest root-to-leaf sum; tree is not empty
    void printPaths() const;                 // each root-to-leaf path on its own line
    void removeSubtree(int val);             // delete the subtree of the first node (preorder) holding val
    int lca(int a, int b) const;             // lowest common ancestor of a and b; -1 if one is missing
    bool isSubtree(const BinTree& other) const;
    void mergeWith(const BinTree& other);    // add values where both have a node, copy the extra nodes of other
    void flatten();                          // relink into a right-only chain in preorder
    bool isSymmetric() const;
    void printAncestors(int val) const;      // from the parent of val up to the root
    void doubleTree();                       // each node gets a copy of itself as its new left child
    int deepestLeavesSum() const;

private:
    TreeNode *root;

    TreeNode* build(const int a[], int n, int i);
    void destroy(TreeNode *r);
    void printInOrder(const TreeNode *r) const;
    void printSideways(const TreeNode *r, string indent) const;

    int countLeaves(const TreeNode *r) const;
    int sumValues(const TreeNode *r) const;
    int getMax(const TreeNode *r) const;
    int height(const TreeNode *r) const;
    int countAtDepth(const TreeNode *r, int k) const;
    bool isFull(const TreeNode *r) const;
    void mirror(TreeNode *r);
    void pruneLeaves(TreeNode *&r);
    bool equals(const TreeNode *a, const TreeNode *b) const;
    bool hasPathSum(const TreeNode *r, int target) const;
    bool isBST(const TreeNode *r, int lo, int hi) const;       // every value must be in (lo, hi)
    void printLevel(const TreeNode *r, int k) const;
    int countLeftChildren(const TreeNode *r) const;
    int levelWeightedSum(const TreeNode *r, int level) const;
    int countEvenInner(const TreeNode *r) const;
    void printLeaves(const TreeNode *r) const;
    string toString(const TreeNode *r) const;
    void printPreorder(const TreeNode *r) const;
    void printPostorder(const TreeNode *r) const;
    int balancedHeight(const TreeNode *r) const;               // the height, or -2 when unbalanced below
    int countNodes(const TreeNode *r) const;
    bool isComplete(const TreeNode *r, int index, int n) const;
    void collapseSingles(TreeNode *&r);
    void fillToLevel(TreeNode *&r, int level, int n);
    void prunePathSum(TreeNode *&r, int max);
    TreeNode* copy(const TreeNode *r) const;
    int diameter(const TreeNode *r, int &best) const;          // returns the height, updates best

    int maxPathSum(const TreeNode *r) const;
    void printPaths(const TreeNode *r, string path) const;
    bool removeSubtree(TreeNode *&r, int val);                 // true once something was removed
    bool containsVal(const TreeNode *r, int val) const;
    const TreeNode* lca(const TreeNode *r, int a, int b) const;
    bool sameTree(const TreeNode *a, const TreeNode *b) const;
    bool isSubtree(const TreeNode *r, const TreeNode *s) const;
    void mergeWith(TreeNode *&r, const TreeNode *o);
    TreeNode* flatten(TreeNode *r);                            // returns the last node of the chain
    bool isMirror(const TreeNode *a, const TreeNode *b) const;
    bool printAncestors(const TreeNode *r, int val) const;     // true when val is below r (or at r)
    void doubleTree(TreeNode *r);
    void deepestLeavesSum(const TreeNode *r, int depth, int &maxDepth, int &sum) const;
};

#endif
`;

const BTREE_GIVEN = C`#include "BinTree.h"

// ---------- provided: you do not need to change anything above the TODO line ----------

BinTree::BinTree(TreeNode *r) : root(r) {}

BinTree::BinTree(const int a[], int n) : root(build(a, n, 0)) {}

// a[i] goes to this spot; its children are a[2i+1] and a[2i+2]; -1 or past the end = no node
TreeNode* BinTree::build(const int a[], int n, int i) {
    if (i >= n || a[i] == -1)
        return nullptr;
    TreeNode *node = new TreeNode(a[i]);
    node->left = build(a, n, 2 * i + 1);
    node->right = build(a, n, 2 * i + 2);
    return node;
}

BinTree::~BinTree() {
    destroy(root);
}

// postorder: both children go before their parent
void BinTree::destroy(TreeNode *r) {
    if (r != nullptr) {
        destroy(r->left);
        destroy(r->right);
        delete r;
    }
}

void BinTree::printInOrder() const {
    printInOrder(root);
    cout << endl;
}

void BinTree::printInOrder(const TreeNode *r) const {
    if (r == nullptr)
        return;
    printInOrder(r->left);
    cout << r->data << " ";
    printInOrder(r->right);
}

void BinTree::printSideways() const {
    printSideways(root, "");
}

// turn your head to the left to read it: the root is on the left edge
void BinTree::printSideways(const TreeNode *r, string indent) const {
    if (r == nullptr)
        return;
    printSideways(r->right, indent + "    ");
    cout << indent << r->data << endl;
    printSideways(r->left, indent + "    ");
}
`;

function btFiles(stub, sol) {
  return [
    { name: 'BinTree.cpp', starter: BTREE_GIVEN + '\n' + TODO_MARK + '\n\n' + stub, solution: BTREE_GIVEN + '\n' + TODO_MARK + '\n\n' + sol + '\n' },
    { name: 'BinTree.h', locked: true, src: BTREE_H },
    { name: 'TreeNode.h', locked: true, src: TNODE_H },
  ];
}
// a = level order with -1 holes; call = "countLeaves()"; o.ret prints the return value, o.after prints the tree
function btTest(name, a, call, o = {}) {
  let c = a.length ? `    int a[] = {${a.join(', ')}};\n    BinTree t(a, ${a.length});\n` : '    BinTree t;\n';
  if (o.other) c += o.other.length ? `    int b[] = {${o.other.join(', ')}};\n    BinTree u(b, ${o.other.length});\n` : '    BinTree u;\n';
  if (o.ret) c += `    cout << boolalpha << "returned: " << t.${call} << endl;\n`;
  else c += `    t.${call};\n`;
  if (o.after) c += '    cout << "in-order: "; t.printInOrder();\n    t.printSideways();\n';
  return { name, code: c };
}
const BT = (o) => Q(Object.assign({ type: 'algo', style: 'lab', lab: 2, files: btFiles(o.stub, o.sol), support: 'none' }, o));

// sample trees (level order)
const T7 = [42, 15, 9, 27, -1, 86, 12, -1, -1, 5, -1, -1, -1, 3, 39];
const TB = [50, 30, 70, 20, 40, 60, 80];
const TS = [8, 3, 10, 1, 6, -1, 14, -1, -1, 4, 7, -1, -1, 13];
const TL = [1, 2, -1, 3, -1, -1, -1, 4];                                  // left chain

FAM('tree-rec', 'Binary tree: recursive functions (BinTree)', 'algo', 'The wrapper pattern: the public method calls a private helper with root. Every helper has the same skeleton — base case for nullptr, then combine the answers of r->left and r->right.');

BT({ id: 'tree-countLeaves', fam: 'tree-rec', title: 'countLeaves()', target: 'countLeaves',
  desc: 'Return the number of leaves (nodes with no children). An empty tree has 0 leaves. Write both the public method and the private recursive helper.',
  stub: 'int BinTree::countLeaves() const\n{\n    /* TODO */\n    return 0;\n}\n\nint BinTree::countLeaves(const TreeNode *r) const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int BinTree::countLeaves() const
{
    return countLeaves(root);
}

int BinTree::countLeaves(const TreeNode *r) const
{
    if (r == nullptr) return 0;
    if (r->left == nullptr && r->right == nullptr) return 1;
    return countLeaves(r->left) + countLeaves(r->right);
}`,
  hints: ['Two base cases: an empty subtree has 0 leaves; a node with no children IS one leaf.', 'Otherwise a node is not a leaf itself: the answer is leaves(left) + leaves(right).', 'if (r == nullptr) return 0;\nif (r->left == nullptr && r->right == nullptr) return 1;\nreturn countLeaves(r->left) + countLeaves(r->right);'],
  tests: [btTest('sample tree', T7, 'countLeaves()', { ret: true }), btTest('empty', [], 'countLeaves()', { ret: true }), btTest('single node', [5], 'countLeaves()', { ret: true }), btTest('full', TB, 'countLeaves()', { ret: true }), btTest('chain', TL, 'countLeaves()', { ret: true })] });

BT({ id: 'tree-findSum', fam: 'tree-rec', title: 'sumValues()', target: 'sumValues',
  desc: 'Return the sum of all values in the tree (0 for an empty tree).',
  stub: 'int BinTree::sumValues() const\n{\n    /* TODO */\n    return 0;\n}\n\nint BinTree::sumValues(const TreeNode *r) const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int BinTree::sumValues() const
{
    return sumValues(root);
}

int BinTree::sumValues(const TreeNode *r) const
{
    if (r == nullptr) return 0;
    return r->data + sumValues(r->left) + sumValues(r->right);
}`,
  hints: ['Empty subtree contributes 0.', 'This node\'s value + sum of the left subtree + sum of the right subtree.', 'if (r == nullptr) return 0;\nreturn r->data + sumValues(r->left) + sumValues(r->right);'],
  tests: [btTest('sample tree', T7, 'sumValues()', { ret: true }), btTest('empty', [], 'sumValues()', { ret: true }), btTest('negatives', [-3, 4, -8], 'sumValues()', { ret: true }), btTest('chain', TL, 'sumValues()', { ret: true })] });

BT({ id: 'tree-getMax', fam: 'tree-rec', title: 'getMax()', target: 'getMax',
  desc: 'Return the largest value. The tree is NOT a search tree, so the maximum can be anywhere: look at the node and BOTH subtrees. Precondition: the tree is not empty (the helper is only called on non-empty subtrees, or handle nullptr yourself).',
  stub: 'int BinTree::getMax() const\n{\n    /* TODO */\n    return 0;\n}\n\nint BinTree::getMax(const TreeNode *r) const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int BinTree::getMax() const
{
    return getMax(root);
}

int BinTree::getMax(const TreeNode *r) const
{
    int max = r->data;
    if (r->left != nullptr) {
        int left = getMax(r->left);
        if (left > max) max = left;
    }
    if (r->right != nullptr) {
        int right = getMax(r->right);
        if (right > max) max = right;
    }
    return max;
}`,
  hints: ['There is no "0" that is safe to return for an empty subtree (all values could be negative). Only recurse into children that exist.', 'Start with max = r->data, then compare with getMax(left) if left exists and getMax(right) if right exists.', 'int max = r->data;\nif (r->left != nullptr) { int l = getMax(r->left); if (l > max) max = l; }\nif (r->right != nullptr) { ... }\nreturn max;'],
  tests: [btTest('sample tree', T7, 'getMax()', { ret: true }), btTest('all negative', [-7, -3, -9, -12], 'getMax()', { ret: true }), btTest('max in a deep leaf', [1, 2, 3, 4, 5, 6, 99], 'getMax()', { ret: true }), btTest('single', [5], 'getMax()', { ret: true })] });

BT({ id: 'tree-height', fam: 'tree-rec', title: 'height()', target: 'height',
  desc: 'Return the height: the number of edges on the longest root-to-leaf path. Empty tree: <b>-1</b>; a single node: 0.',
  stub: 'int BinTree::height() const\n{\n    /* TODO */\n    return 0;\n}\n\nint BinTree::height(const TreeNode *r) const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int BinTree::height() const
{
    return height(root);
}

int BinTree::height(const TreeNode *r) const
{
    if (r == nullptr) return -1;
    int hl = height(r->left);
    int hr = height(r->right);
    return 1 + (hl > hr ? hl : hr);
}`,
  hints: ['With height(nullptr) = -1, a leaf gets 1 + max(-1, -1) = 0 automatically.', 'height = 1 + max(height(left), height(right)).', 'if (r == nullptr) return -1;\nint hl = height(r->left), hr = height(r->right);\nreturn 1 + (hl > hr ? hl : hr);'],
  tests: [btTest('sample tree', T7, 'height()', { ret: true }), btTest('empty', [], 'height()', { ret: true }), btTest('single', [5], 'height()', { ret: true }), btTest('left chain', TL, 'height()', { ret: true }), btTest('full 3 levels', TB, 'height()', { ret: true })] });

BT({ id: 'tree-countAtDepth', fam: 'tree-rec', title: 'countAtDepth(k)', target: 'countAtDepth',
  desc: 'Return how many nodes are at depth <code>k</code> (the root is at depth 0). Pass the remaining depth down the recursion.',
  stub: 'int BinTree::countAtDepth(int k) const\n{\n    /* TODO */\n    return 0;\n}\n\nint BinTree::countAtDepth(const TreeNode *r, int k) const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int BinTree::countAtDepth(int k) const
{
    return countAtDepth(root, k);
}

int BinTree::countAtDepth(const TreeNode *r, int k) const
{
    if (r == nullptr) return 0;
    if (k == 0) return 1;
    return countAtDepth(r->left, k - 1) + countAtDepth(r->right, k - 1);
}`,
  hints: ['Going one level down means "k-1 levels left to go".', 'Base cases: nullptr → 0; k == 0 → this node is at the asked depth → 1.', 'return countAtDepth(r->left, k - 1) + countAtDepth(r->right, k - 1);'],
  tests: [btTest('depth 2', T7, 'countAtDepth(2)', { ret: true }), btTest('root', T7, 'countAtDepth(0)', { ret: true }), btTest('deepest', T7, 'countAtDepth(3)', { ret: true }), btTest('too deep', TB, 'countAtDepth(5)', { ret: true }), btTest('empty', [], 'countAtDepth(0)', { ret: true })] });

BT({ id: 'tree-printLevel', fam: 'tree-rec', title: 'printLevel(k)', target: 'printLevel',
  desc: 'Print the values at depth <code>k</code> from left to right, each followed by a space, then <code>endl</code> (print just the endl if the level is empty).',
  stub: 'void BinTree::printLevel(int k) const\n{\n    /* TODO */\n}\n\nvoid BinTree::printLevel(const TreeNode *r, int k) const\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::printLevel(int k) const
{
    printLevel(root, k);
    cout << endl;
}

void BinTree::printLevel(const TreeNode *r, int k) const
{
    if (r == nullptr) return;
    if (k == 0) {
        cout << r->data << " ";
        return;
    }
    printLevel(r->left, k - 1);
    printLevel(r->right, k - 1);
}`,
  hints: ['Same recursion as countAtDepth, but print instead of count. Visiting left before right gives left-to-right order.', 'The endl belongs to the PUBLIC method — the helper runs many times.', 'helper: if (!r) return; if (k == 0) { cout << r->data << " "; return; } recurse left then right with k-1.'],
  tests: [btTest('level 1', T7, 'printLevel(1)'), btTest('level 3', T7, 'printLevel(3)'), btTest('root', TB, 'printLevel(0)'), btTest('empty level', TB, 'printLevel(4)')] });

BT({ id: 'tree-isFull', fam: 'tree-rec', title: 'isFull()', target: 'isFull',
  desc: 'A tree is <i>full</i> if every node has either 0 or 2 children. Return whether this tree is full (the empty tree is full).',
  stub: 'bool BinTree::isFull() const\n{\n    /* TODO */\n    return false;\n}\n\nbool BinTree::isFull(const TreeNode *r) const\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`bool BinTree::isFull() const
{
    return isFull(root);
}

bool BinTree::isFull(const TreeNode *r) const
{
    if (r == nullptr) return true;
    if ((r->left == nullptr) != (r->right == nullptr)) return false;   // exactly one child
    return isFull(r->left) && isFull(r->right);
}`,
  hints: ['A node breaks the rule when exactly ONE of its children is nullptr.', 'Otherwise both subtrees must be full too: combine with &&.', 'if (!r) return true;\nif ((r->left == nullptr) != (r->right == nullptr)) return false;\nreturn isFull(r->left) && isFull(r->right);'],
  tests: [btTest('full', TB, 'isFull()', { ret: true }), btTest('one child somewhere', T7, 'isFull()', { ret: true }), btTest('empty', [], 'isFull()', { ret: true }), btTest('single', [5], 'isFull()', { ret: true }), btTest('deep one-child', [1, 2, 3, -1, -1, 6, 7, -1, -1, -1, -1, 8], 'isFull()', { ret: true })] });

BT({ id: 'tree-mirror', fam: 'tree-rec', title: 'mirror()', target: 'mirror', checks: { noNew: true },
  desc: 'Turn the tree into its mirror image: swap the left and right child of EVERY node. Relink the existing nodes — no new nodes.',
  stub: 'void BinTree::mirror()\n{\n    /* TODO */\n}\n\nvoid BinTree::mirror(TreeNode *r)\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::mirror()
{
    mirror(root);
}

void BinTree::mirror(TreeNode *r)
{
    if (r == nullptr) return;
    TreeNode *tmp = r->left;
    r->left = r->right;
    r->right = tmp;
    mirror(r->left);
    mirror(r->right);
}`,
  hints: ['Swap the two child pointers of this node with a temporary, then do the same for both subtrees.', 'Order does not matter as long as you recurse into BOTH children.', 'TreeNode *tmp = r->left; r->left = r->right; r->right = tmp; mirror(r->left); mirror(r->right);'],
  tests: [btTest('sample tree', T7, 'mirror()', { after: true }), btTest('full', TB, 'mirror()', { after: true }), btTest('empty', [], 'mirror()', { after: true }), btTest('chain', TL, 'mirror()', { after: true })] });

BT({ id: 'tree-pruneLeaves', fam: 'tree-rec', title: 'pruneLeaves()', target: 'pruneLeaves',
  desc: 'Delete every leaf of the tree (once — the new leaves stay). The helper takes <code>TreeNode *&amp;r</code>: assigning <code>r = nullptr</code> changes the parent\'s pointer itself. Delete the removed nodes.',
  stub: 'void BinTree::pruneLeaves()\n{\n    /* TODO */\n}\n\nvoid BinTree::pruneLeaves(TreeNode *&r)\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::pruneLeaves()
{
    pruneLeaves(root);
}

void BinTree::pruneLeaves(TreeNode *&r)
{
    if (r == nullptr) return;
    if (r->left == nullptr && r->right == nullptr) {
        delete r;
        r = nullptr;            // r is the parent's left/right (or root) itself
        return;
    }
    pruneLeaves(r->left);
    pruneLeaves(r->right);
}`,
  hints: ['Because r is a reference to the pointer stored in the parent, "r = nullptr" unlinks the leaf from its parent — no need to look one level down.', 'Leaf: delete r; r = nullptr; return. Otherwise recurse into both children (do NOT re-check this node afterwards, or you would remove the new leaves too).', 'if (!r) return;\nif (!r->left && !r->right) { delete r; r = nullptr; return; }\npruneLeaves(r->left); pruneLeaves(r->right);'],
  tests: [btTest('sample tree', T7, 'pruneLeaves()', { after: true }), btTest('full', TB, 'pruneLeaves()', { after: true }), btTest('single node', [5], 'pruneLeaves()', { after: true }), btTest('chain', TL, 'pruneLeaves()', { after: true })] });

BT({ id: 'tree-equals', fam: 'tree-rec', title: 'equals(other)', target: 'equals',
  desc: 'Return true if <code>other</code> has exactly the same shape and the same values in the same places. (The private helper walks both trees at the same time.)',
  stub: 'bool BinTree::equals(const BinTree& other) const\n{\n    /* TODO */\n    return false;\n}\n\nbool BinTree::equals(const TreeNode *a, const TreeNode *b) const\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`bool BinTree::equals(const BinTree& other) const
{
    return equals(root, other.root);     // same class: other.root is accessible
}

bool BinTree::equals(const TreeNode *a, const TreeNode *b) const
{
    if (a == nullptr || b == nullptr) return a == b;    // both empty → true, one empty → false
    return a->data == b->data && equals(a->left, b->left) && equals(a->right, b->right);
}`,
  hints: ['Base case: if either is nullptr, they are equal only if both are.', 'Otherwise: same data AND equal left subtrees AND equal right subtrees.', 'if (!a || !b) return a == b;\nreturn a->data == b->data && equals(a->left, b->left) && equals(a->right, b->right);'],
  tests: [btTest('same', T7, 'equals(u)', { ret: true, other: T7 }), btTest('different value', TB, 'equals(u)', { ret: true, other: [50, 30, 70, 20, 41, 60, 80] }), btTest('different shape', [1, 2, 3], 'equals(u)', { ret: true, other: [1, 2, 3, 4] }), btTest('both empty', [], 'equals(u)', { ret: true, other: [] }), btTest('one empty', [1], 'equals(u)', { ret: true, other: [] })] });

BT({ id: 'tree-hasPathSum', fam: 'tree-rec', title: 'hasPathSum(target)', target: 'hasPathSum',
  desc: 'Return true if some <b>root-to-leaf</b> path has values summing to <code>target</code>. A path must end at a leaf. Empty tree: false.',
  stub: 'bool BinTree::hasPathSum(int target) const\n{\n    /* TODO */\n    return false;\n}\n\nbool BinTree::hasPathSum(const TreeNode *r, int target) const\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`bool BinTree::hasPathSum(int target) const
{
    return hasPathSum(root, target);
}

bool BinTree::hasPathSum(const TreeNode *r, int target) const
{
    if (r == nullptr) return false;
    int rest = target - r->data;
    if (r->left == nullptr && r->right == nullptr) return rest == 0;
    return hasPathSum(r->left, rest) || hasPathSum(r->right, rest);
}`,
  hints: ['Subtract this node\'s value and ask the children for the rest.', 'The check "rest == 0" is only valid AT A LEAF — a path that stops in the middle does not count.', 'if (!r) return false; int rest = target - r->data;\nif (!r->left && !r->right) return rest == 0;\nreturn hasPathSum(r->left, rest) || hasPathSum(r->right, rest);'],
  tests: [btTest('exists', TS, 'hasPathSum(21)', { ret: true }), btTest('stops at an inner node only', TS, 'hasPathSum(11)', { ret: true }), btTest('right path', TS, 'hasPathSum(45)', { ret: true }), btTest('empty', [], 'hasPathSum(0)', { ret: true }), btTest('single', [7], 'hasPathSum(7)', { ret: true })] });

BT({ id: 'tree-isBST', fam: 'tree-rec', title: 'isBST()', target: 'isBST',
  desc: 'Return true if the tree is a binary search tree: for EVERY node, all values in its left subtree are smaller and all values in its right subtree are larger (no duplicates). Checking only the children is not enough — pass the allowed range <code>(lo, hi)</code> down.',
  stub: 'bool BinTree::isBST() const\n{\n    /* TODO */\n    return false;\n}\n\nbool BinTree::isBST(const TreeNode *r, int lo, int hi) const\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`bool BinTree::isBST() const
{
    return isBST(root, INT_MIN, INT_MAX);
}

bool BinTree::isBST(const TreeNode *r, int lo, int hi) const
{
    if (r == nullptr) return true;
    if (r->data <= lo || r->data >= hi) return false;
    return isBST(r->left, lo, r->data) && isBST(r->right, r->data, hi);
}`,
  hints: ['Going left, the node\'s value becomes the new upper bound; going right, the new lower bound.', 'Start with (INT_MIN, INT_MAX) — values in the tests never hit those limits.', 'if (!r) return true; if (r->data <= lo || r->data >= hi) return false;\nreturn isBST(r->left, lo, r->data) && isBST(r->right, r->data, hi);'],
  tests: [btTest('valid', TB, 'isBST()', { ret: true }), btTest('grandchild breaks it', [50, 30, 70, 20, 55, 60, 80], 'isBST()', { ret: true }), btTest('child breaks it', [50, 30, 70, 40, 20], 'isBST()', { ret: true }), btTest('duplicate', [5, 5], 'isBST()', { ret: true }), btTest('empty', [], 'isBST()', { ret: true }), btTest('valid deeper', TS, 'isBST()', { ret: true })] });

// ============================================================
//  SortedTree: a binary search tree of distinct ints, built on the same TreeNode
// ============================================================
const SRT_H = C`#ifndef SORTEDTREE_H
#define SORTEDTREE_H
#include <iostream>
#include <string>
#include <list>
#include "TreeNode.h"
using namespace std;

// A binary search tree of distinct ints: smaller values on the left, larger on the right.
class SortedTree {
public:
    SortedTree();
    SortedTree(const SortedTree& other);            // exercise: deep copy, same shape
    SortedTree& operator=(const SortedTree& other); // exercise
    ~SortedTree();

    // provided
    void add(int value);               // a value already in the tree is ignored
    void print();                      // in order, separated by " ", then endl
    void printSideways();

    // ---- exercises ----
    void addR(int value);              // write add yourself (same rules)
    bool contains(int value);
    int getMin();                      // tree is not empty
    int getMax();                      // tree is not empty
    void remove(int value);            // missing value: no change
    int countRange(int lo, int hi);    // values v with lo <= v <= hi
    int kthSmallest(int k);            // k = 1 gives the minimum; 1 <= k <= size
    int successor(int value);          // smallest value > value, or -1
    int floorOf(int value);            // largest value <= value, or -1
    int ceilingOf(int value);          // smallest value >= value, or -1
    int lca(int a, int b);             // lowest common ancestor of two values in the tree
    void trim(int lo, int hi);         // keep only the values inside [lo, hi]
    void buildBalanced(const int a[], int n);   // a is sorted and the tree is empty; root = a[(lo + hi) / 2]
    void removeMin();                  // empty tree: no change
    void toList(list<int>& out);       // append the values in increasing order
    list<int> rangeList(int lo, int hi);        // values v with lo <= v <= hi, increasing
    int depthOf(int value);            // the root is depth 0; -1 if missing
    void printPath(int value);         // values from the root down to value (or where it would be), then endl
    int secondLargest();               // at least 2 values
    int closest(int value);            // the nearest value (tie: the smaller one); tree is not empty

private:
    TreeNode *root;

    void add(TreeNode *&r, int value);
    void destroy(TreeNode *r);
    void print(TreeNode *r);
    void printSideways(TreeNode *r, string indent);

    void addR(TreeNode *&r, int value);
    bool contains(TreeNode *r, int value);
    int getMin(TreeNode *r);
    int getMax(TreeNode *r);
    void remove(TreeNode *&r, int value);
    int countRange(TreeNode *r, int lo, int hi);
    int kthSmallest(TreeNode *r, int &k);
    void trim(TreeNode *&r, int lo, int hi);
    void destroyCount(TreeNode *r);
    TreeNode* buildBalanced(const int a[], int lo, int hi);
    void removeMin(TreeNode *&r);
    void toList(TreeNode *r, list<int>& out);
    void rangeList(TreeNode *r, int lo, int hi, list<int>& out);
    TreeNode* copy(TreeNode *r);
};

#endif
`;

const SRT_GIVEN = C`#include "SortedTree.h"

// ---------- provided: you do not need to change anything above the TODO line ----------

SortedTree::SortedTree() : root(nullptr) {}

SortedTree::~SortedTree() {
    destroy(root);
}

void SortedTree::destroy(TreeNode *r) {
    if (r != nullptr) {
        destroy(r->left);
        destroy(r->right);
        delete r;
    }
}

void SortedTree::add(int value) {
    add(root, value);
}

// r is a reference to the pointer that should hold the new node
void SortedTree::add(TreeNode *&r, int value) {
    if (r == nullptr)
        r = new TreeNode(value);
    else if (value < r->data)
        add(r->left, value);
    else if (value > r->data)
        add(r->right, value);
    // equal: already here, nothing to do
}

void SortedTree::print() {
    print(root);
    cout << endl;
}

void SortedTree::print(TreeNode *r) {
    if (r == nullptr)
        return;
    print(r->left);
    cout << r->data << " ";
    print(r->right);
}

void SortedTree::printSideways() {
    printSideways(root, "");
}

void SortedTree::printSideways(TreeNode *r, string indent) {
    if (r == nullptr)
        return;
    printSideways(r->right, indent + "    ");
    cout << indent << r->data << endl;
    printSideways(r->left, indent + "    ");
}
`;
function srtFiles(stub, sol) {
  return [
    { name: 'SortedTree.cpp', starter: SRT_GIVEN + '\n' + TODO_MARK + '\n\n' + stub, solution: SRT_GIVEN + '\n' + TODO_MARK + '\n\n' + sol + '\n' },
    { name: 'SortedTree.h', locked: true, src: SRT_H },
    { name: 'TreeNode.h', locked: true, src: TNODE_H },
  ];
}
// vals are added in this order with the GIVEN add()
function stTest(name, vals, call, o = {}) {
  let c = '    SortedTree t;\n';
  if (vals.length) c += `    int a[] = {${vals.join(', ')}};\n    for (int i = 0; i < ${vals.length}; i++) t.add(a[i]);\n`;
  if (o.useR) c = '    SortedTree t;\n' + (vals.length ? `    int a[] = {${vals.join(', ')}};\n    for (int i = 0; i < ${vals.length}; i++) t.addR(a[i]);\n` : '');
  for (const cl of [].concat(call)) {
    if (!cl) continue;
    if (o.ret) c += `    cout << boolalpha << "${cl.replace(/"/g, '\\"')} -> " << t.${cl} << endl;\n`;
    else c += `    t.${cl};\n`;
  }
  if (o.after) c += '    cout << "in-order: "; t.print();\n    t.printSideways();\n';
  return { name, code: c };
}
const ST = (o) => Q(Object.assign({ type: 'algo', style: 'lab', lab: 2, files: srtFiles(o.stub, o.sol), support: 'none' }, o));
const B1 = [50, 30, 70, 20, 40, 60, 80];
const B2 = [41, 20, 65, 11, 29, 50, 91, 32, 72, 99];
const B3 = [8, 3, 10, 1, 6, 14, 4, 7, 13];

FAM('bst-ops', 'Binary search tree (SortedTree)', 'algo', 'Use the ordering: at every node you go ONE way. The *& parameter lets the helper change the parent\'s pointer directly (add, remove, trim).');

ST({ id: 'bst-add', fam: 'bst-ops', title: 'addR(value)  (TreeNode *&r)', target: 'addR',
  desc: 'Write your own <code>add</code>: insert <code>value</code> keeping the BST order; a duplicate is ignored. The helper takes <code>TreeNode *&amp;r</code> — when <code>r</code> is nullptr, <code>r = new TreeNode(value)</code> links the new node into its parent. (The tests build the tree with YOUR addR.)',
  stub: 'void SortedTree::addR(int value)\n{\n    /* TODO */\n}\n\nvoid SortedTree::addR(TreeNode *&r, int value)\n{\n    /* TODO */\n}\n',
  sol: C`void SortedTree::addR(int value)
{
    addR(root, value);
}

void SortedTree::addR(TreeNode *&r, int value)
{
    if (r == nullptr) r = new TreeNode(value);
    else if (value < r->data) addR(r->left, value);
    else if (value > r->data) addR(r->right, value);
}`,
  hints: ['With a reference to the pointer, the empty spot IS the variable you assign: r = new TreeNode(value).', 'Smaller → go left, larger → go right, equal → do nothing.', 'if (!r) r = new TreeNode(value);\nelse if (value < r->data) addR(r->left, value);\nelse if (value > r->data) addR(r->right, value);'],
  tests: [stTest('mixed sequence', B2, null, { useR: true, after: true }), stTest('ascending (degenerate)', [1, 2, 3, 4], null, { useR: true, after: true }), stTest('duplicates ignored', [5, 3, 5, 3, 8], null, { useR: true, after: true }), stTest('single', [9], null, { useR: true, after: true })] });

ST({ id: 'bst-contains', fam: 'bst-ops', title: 'contains(value)', target: 'contains',
  desc: 'Return whether <code>value</code> is in the tree. Use the BST order: look at ONE subtree per step (O(height), not O(n)).',
  stub: 'bool SortedTree::contains(int value)\n{\n    /* TODO */\n    return false;\n}\n\nbool SortedTree::contains(TreeNode *r, int value)\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`bool SortedTree::contains(int value)
{
    return contains(root, value);
}

bool SortedTree::contains(TreeNode *r, int value)
{
    if (r == nullptr) return false;
    if (value == r->data) return true;
    if (value < r->data) return contains(r->left, value);
    return contains(r->right, value);
}`,
  hints: ['Not found when you fall off the tree (nullptr).', 'Equal → true; smaller → search only the left subtree; larger → only the right.', 'if (!r) return false; if (value == r->data) return true;\nreturn value < r->data ? contains(r->left, value) : contains(r->right, value);'],
  tests: [stTest('present / absent', B2, ['contains(29)', 'contains(30)', 'contains(41)', 'contains(99)', 'contains(0)'], { ret: true }), stTest('empty', [], ['contains(1)'], { ret: true })] });

ST({ id: 'bst-getMinMax', fam: 'bst-ops', title: 'getMin() / getMax()', target: ['getMin', 'getMax'],
  desc: 'Return the smallest and the largest value. In a BST the minimum is the left-most node, the maximum the right-most node — no need to look at the other side. Precondition: the tree is not empty.',
  stub: 'int SortedTree::getMin()\n{\n    /* TODO */\n    return 0;\n}\n\nint SortedTree::getMin(TreeNode *r)\n{\n    /* TODO */\n    return 0;\n}\n\nint SortedTree::getMax()\n{\n    /* TODO */\n    return 0;\n}\n\nint SortedTree::getMax(TreeNode *r)\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int SortedTree::getMin()
{
    return getMin(root);
}

int SortedTree::getMin(TreeNode *r)
{
    if (r->left == nullptr) return r->data;
    return getMin(r->left);
}

int SortedTree::getMax()
{
    return getMax(root);
}

int SortedTree::getMax(TreeNode *r)
{
    while (r->right != nullptr)
        r = r->right;
    return r->data;
}`,
  hints: ['Keep going left while there IS a left child; the node where you stop is the minimum.', 'Recursive or a loop — both are fine. Stop condition: r->left == nullptr (not r == nullptr: you need the node, not the empty spot).', 'if (r->left == nullptr) return r->data; return getMin(r->left);'],
  tests: [stTest('sample tree', B2, ['getMin()', 'getMax()'], { ret: true }), stTest('root is the min', [5, 8, 9], ['getMin()', 'getMax()'], { ret: true }), stTest('single', [7], ['getMin()', 'getMax()'], { ret: true })] });

ST({ id: 'bst-remove', fam: 'bst-ops', title: 'remove(value)  — copy the successor', target: 'remove',
  desc: 'Remove <code>value</code> (no effect if it is missing), with this algorithm:<br>• leaf → delete it, the parent\'s pointer becomes nullptr;<br>• one child → replace the node by that child;<br>• two children → copy the <b>minimum of the right subtree</b> into this node, then remove that minimum from the right subtree.<br>Delete every removed node.',
  stub: 'void SortedTree::remove(int value)\n{\n    /* TODO */\n}\n\nvoid SortedTree::remove(TreeNode *&r, int value)\n{\n    /* TODO */\n}\n',
  sol: C`void SortedTree::remove(int value)
{
    remove(root, value);
}

void SortedTree::remove(TreeNode *&r, int value)
{
    if (r == nullptr) return;
    if (value < r->data) remove(r->left, value);
    else if (value > r->data) remove(r->right, value);
    else if (r->left != nullptr && r->right != nullptr) {     // two children
        TreeNode *m = r->right;
        while (m->left != nullptr) m = m->left;               // min of the right subtree
        r->data = m->data;
        remove(r->right, m->data);
    } else {                                                  // 0 or 1 child
        TreeNode *old = r;
        r = (r->left != nullptr) ? r->left : r->right;
        delete old;
    }
}`,
  hints: ['First find the node with the usual left/right search. The *& makes "replace this node" a single assignment to r.', 'Leaf and one-child are the SAME case: r = (r->left != nullptr) ? r->left : r->right; then delete the old node (save it first!).', 'Two children: m = min of r->right; r->data = m->data; remove(r->right, m->data);  — the minimum has no left child, so that second removal is the easy case.'],
  tests: [stTest('leaf', B2, 'remove(32)', { after: true }), stTest('one child', B2, 'remove(29)', { after: true }), stTest('two children', B2, 'remove(65)', { after: true }), stTest('root', B2, 'remove(41)', { after: true }), stTest('missing', B1, 'remove(55)', { after: true }), stTest('until empty', [2, 1, 3], ['remove(2)', 'remove(1)', 'remove(3)'], { after: true })] });

ST({ id: 'bst-countRange', fam: 'bst-ops', title: 'countRange(lo, hi)', target: 'countRange',
  desc: 'Return how many values <code>v</code> satisfy <code>lo &lt;= v &lt;= hi</code>. Prune: if this node is below <code>lo</code>, nothing on its left can be in range — do not visit that subtree (and symmetrically for <code>hi</code>).',
  stub: 'int SortedTree::countRange(int lo, int hi)\n{\n    /* TODO */\n    return 0;\n}\n\nint SortedTree::countRange(TreeNode *r, int lo, int hi)\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int SortedTree::countRange(int lo, int hi)
{
    return countRange(root, lo, hi);
}

int SortedTree::countRange(TreeNode *r, int lo, int hi)
{
    if (r == nullptr) return 0;
    if (r->data < lo) return countRange(r->right, lo, hi);
    if (r->data > hi) return countRange(r->left, lo, hi);
    return 1 + countRange(r->left, lo, hi) + countRange(r->right, lo, hi);
}`,
  hints: ['Three situations at a node: below the range, above the range, inside the range.', 'Below → only the right subtree can help; above → only the left; inside → count 1 and look at both sides.', 'if (!r) return 0; if (r->data < lo) return countRange(r->right, lo, hi);\nif (r->data > hi) return countRange(r->left, lo, hi);\nreturn 1 + countRange(r->left, lo, hi) + countRange(r->right, lo, hi);'],
  tests: [stTest('middle', B2, ['countRange(25, 70)'], { ret: true }), stTest('inclusive ends', B2, ['countRange(20, 50)'], { ret: true }), stTest('nothing', B2, ['countRange(42, 49)'], { ret: true }), stTest('everything', B2, ['countRange(0, 100)'], { ret: true }), stTest('empty', [], ['countRange(0, 10)'], { ret: true })] });

ST({ id: 'bst-kthSmallest', fam: 'bst-ops', title: 'kthSmallest(k)', target: 'kthSmallest',
  desc: 'Return the k-th smallest value (k = 1 is the minimum). Do an in-order walk and count down <code>k</code> — the helper receives <code>int &amp;k</code>, so every call sees the same counter. Return -1 from a subtree where it was not found.',
  stub: 'int SortedTree::kthSmallest(int k)\n{\n    /* TODO */\n    return 0;\n}\n\nint SortedTree::kthSmallest(TreeNode *r, int &k)\n{\n    /* TODO */\n    return -1;\n}\n',
  sol: C`int SortedTree::kthSmallest(int k)
{
    return kthSmallest(root, k);
}

int SortedTree::kthSmallest(TreeNode *r, int &k)
{
    if (r == nullptr) return -1;
    int left = kthSmallest(r->left, k);
    if (left != -1) return left;          // found in the left subtree
    k--;
    if (k == 0) return r->data;           // this node is the k-th
    return kthSmallest(r->right, k);
}`,
  hints: ['In-order visits values in increasing order. Each visited node uses up one of the k.', 'Search left first; if it was found there, pass it up. Otherwise count this node (k--), and if k became 0 this node is the answer; else continue on the right.', 'int left = kthSmallest(r->left, k); if (left != -1) return left;\nif (--k == 0) return r->data;\nreturn kthSmallest(r->right, k);'],
  tests: [stTest('1st..4th', B2, ['kthSmallest(1)', 'kthSmallest(2)', 'kthSmallest(4)', 'kthSmallest(10)'], { ret: true }), stTest('root position', B1, ['kthSmallest(4)'], { ret: true }), stTest('single', [7], ['kthSmallest(1)'], { ret: true })] });

ST({ id: 'bst-successor', fam: 'bst-ops', title: 'successor(value)', target: 'successor',
  desc: 'Return the smallest value strictly greater than <code>value</code>, or -1 if there is none. <code>value</code> does NOT have to be in the tree. Walk from the root once: when you go LEFT from a node, that node is a candidate.',
  stub: 'int SortedTree::successor(int value)\n{\n    /* TODO */\n    return -1;\n}\n',
  sol: C`int SortedTree::successor(int value)
{
    int best = -1;
    TreeNode *r = root;
    while (r != nullptr) {
        if (r->data > value) {     // a candidate; a smaller one can only be on the left
            best = r->data;
            r = r->left;
        } else {
            r = r->right;
        }
    }
    return best;
}`,
  hints: ['A node bigger than value might be the answer, but something smaller-yet-still-bigger can only be in its LEFT subtree.', 'Keep "best so far": when r->data > value → best = r->data, go left; otherwise go right. Stop at nullptr.', 'int best = -1; for (TreeNode* r = root; r != nullptr; ) { if (r->data > value) { best = r->data; r = r->left; } else r = r->right; } return best;'],
  tests: [stTest('in the tree', B2, ['successor(29)', 'successor(41)', 'successor(65)'], { ret: true }), stTest('not in the tree', B2, ['successor(30)', 'successor(0)', 'successor(60)'], { ret: true }), stTest('no successor', B2, ['successor(99)', 'successor(150)'], { ret: true }), stTest('empty', [], ['successor(5)'], { ret: true })] });

ST({ id: 'bst-floorCeil', fam: 'bst-ops', title: 'floorOf / ceilingOf', target: ['floorOf', 'ceilingOf'],
  desc: '<code>floorOf(v)</code>: largest value &lt;= v; <code>ceilingOf(v)</code>: smallest value &gt;= v. Return -1 if there is none. Same one-walk idea as successor — an exact match is the answer immediately.',
  stub: 'int SortedTree::floorOf(int value)\n{\n    /* TODO */\n    return -1;\n}\n\nint SortedTree::ceilingOf(int value)\n{\n    /* TODO */\n    return -1;\n}\n',
  sol: C`int SortedTree::floorOf(int value)
{
    int best = -1;
    TreeNode *r = root;
    while (r != nullptr) {
        if (r->data == value) return value;
        if (r->data < value) { best = r->data; r = r->right; }   // candidate; a larger one is on the right
        else r = r->left;
    }
    return best;
}

int SortedTree::ceilingOf(int value)
{
    int best = -1;
    TreeNode *r = root;
    while (r != nullptr) {
        if (r->data == value) return value;
        if (r->data > value) { best = r->data; r = r->left; }
        else r = r->right;
    }
    return best;
}`,
  hints: ['Floor: a node smaller than value is a candidate, but a better (larger) candidate can only be on its RIGHT.', 'Exact match → return it at once. Ceiling is the mirror: candidates are bigger nodes, then go left.', 'floor: if (r->data < value) { best = r->data; r = r->right; } else r = r->left;'],
  tests: [stTest('between values', B2, ['floorOf(30)', 'ceilingOf(30)', 'floorOf(66)', 'ceilingOf(66)'], { ret: true }), stTest('exact', B2, ['floorOf(50)', 'ceilingOf(50)'], { ret: true }), stTest('outside', B2, ['floorOf(5)', 'ceilingOf(5)', 'floorOf(100)', 'ceilingOf(100)'], { ret: true })] });

ST({ id: 'bst-lca', fam: 'bst-ops', title: 'lca(a, b)', target: 'lca',
  desc: 'Both <code>a</code> and <code>b</code> are in the tree. Return their lowest common ancestor: the deepest node that has both in its subtree (a node is an ancestor of itself). In a BST: while both are on the same side, go to that side; the first node that splits them (or equals one of them) is the answer.',
  stub: 'int SortedTree::lca(int a, int b)\n{\n    /* TODO */\n    return -1;\n}\n',
  sol: C`int SortedTree::lca(int a, int b)
{
    TreeNode *r = root;
    while (r != nullptr) {
        if (a < r->data && b < r->data) r = r->left;
        else if (a > r->data && b > r->data) r = r->right;
        else return r->data;          // they split here (or one of them IS this node)
    }
    return -1;
}`,
  hints: ['If both are smaller than this node, the answer is in the left subtree; both larger → right.', 'Otherwise this node separates them (or is one of them): it is the answer.', 'while (r) { if (a < r->data && b < r->data) r = r->left; else if (a > r->data && b > r->data) r = r->right; else return r->data; }'],
  tests: [stTest('split at root', B2, ['lca(11, 99)', 'lca(29, 50)'], { ret: true }), stTest('deeper', B2, ['lca(11, 32)', 'lca(72, 99)', 'lca(29, 32)'], { ret: true }), stTest('one is ancestor', B2, ['lca(65, 72)', 'lca(41, 32)'], { ret: true })] });

ST({ id: 'bst-trim', fam: 'bst-ops', title: 'trim(lo, hi)', target: 'trim',
  desc: 'Remove every value outside <code>[lo, hi]</code> and delete those nodes. The result must still be a BST built from the remaining nodes (relink, do not copy values). Hint: if <code>r->data &lt; lo</code>, then <code>r</code> and its whole LEFT subtree go; the answer for this spot is the trimmed right subtree.',
  stub: 'void SortedTree::trim(int lo, int hi)\n{\n    /* TODO */\n}\n\nvoid SortedTree::trim(TreeNode *&r, int lo, int hi)\n{\n    /* TODO */\n}\n\nvoid SortedTree::destroyCount(TreeNode *r)\n{\n    // optional helper: delete a whole subtree\n}\n',
  sol: C`void SortedTree::trim(int lo, int hi)
{
    trim(root, lo, hi);
}

void SortedTree::trim(TreeNode *&r, int lo, int hi)
{
    if (r == nullptr) return;
    if (r->data < lo) {                 // r and everything on its left are too small
        TreeNode *old = r;
        r = r->right;
        old->right = nullptr;
        destroyCount(old);              // deletes old and its left subtree
        trim(r, lo, hi);
    } else if (r->data > hi) {          // r and everything on its right are too big
        TreeNode *old = r;
        r = r->left;
        old->left = nullptr;
        destroyCount(old);
        trim(r, lo, hi);
    } else {
        trim(r->left, lo, hi);
        trim(r->right, lo, hi);
    }
}

void SortedTree::destroyCount(TreeNode *r)
{
    if (r == nullptr) return;
    destroyCount(r->left);
    destroyCount(r->right);
    delete r;
}`,
  hints: ['Too small at r: r AND its left subtree are all too small → throw them away; what stays in this spot is (the trimmed) r->right.', 'Before deleting old, cut the link you keep (old->right = nullptr) so deleting the subtree does not delete the part you kept.', 'if (r->data < lo) { TreeNode* old = r; r = r->right; old->right = nullptr; destroyCount(old); trim(r, lo, hi); }'],
  tests: [stTest('middle range', B2, 'trim(25, 70)', { after: true }), stTest('cut the root away', B2, 'trim(50, 100)', { after: true }), stTest('keep all', B1, 'trim(0, 100)', { after: true }), stTest('keep none', B1, 'trim(55, 58)', { after: true })] });

// ============================================================
//  More BinTree exercises
// ============================================================
const TU = [3, 5, 2, 1, -1, 4, 6];                    // small mixed tree
const TW = [2, 8, 1, 0, -1, 7, 6, -1, -1, -1, -1, -1, 4, -1, 9];
FAM('tree-more', 'Binary tree: more exam classics (BinTree)', 'algo', 'Exam-style BinTree methods: traversals with output, rebuilding the tree with *&, copying, and questions that need a value passed DOWN (depth, path sum) or returned UP (height, balance).');

const IT2 = (o) => BT(Object.assign({ fam: 'tree-more' }, o));
const IT_MUT = new Set(['mirror', 'pruneLeaves', 'collapseSingles', 'fillToLevel', 'prunePathSum', 'doublePositives', 'removeAtDepth', 'makePerfect']);   // the only non-const BinTree methods
const pub = (ret, name, args, call) => `${ret} BinTree::${name}(${args})${IT_MUT.has(name) ? '' : ' const'}\n{\n    ${ret === 'void' ? '' : 'return '}${call};\n}`;

IT2({ id: 'tree-traversals', title: 'printPreorder / printPostorder', target: ['printPreorder', 'printPostorder'],
  desc: 'Print the values in <b>pre-order</b> (node, left, right) and in <b>post-order</b> (left, right, node), each value followed by a space, then <code>endl</code>. (The given <code>printInOrder()</code> is the in-order version — compare.)',
  stub: 'void BinTree::printPreorder() const\n{\n    /* TODO */\n}\n\nvoid BinTree::printPreorder(const TreeNode *r) const\n{\n    /* TODO */\n}\n\nvoid BinTree::printPostorder() const\n{\n    /* TODO */\n}\n\nvoid BinTree::printPostorder(const TreeNode *r) const\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::printPreorder() const
{
    printPreorder(root);
    cout << endl;
}

void BinTree::printPreorder(const TreeNode *r) const
{
    if (r == nullptr) return;
    cout << r->data << " ";
    printPreorder(r->left);
    printPreorder(r->right);
}

void BinTree::printPostorder() const
{
    printPostorder(root);
    cout << endl;
}

void BinTree::printPostorder(const TreeNode *r) const
{
    if (r == nullptr) return;
    printPostorder(r->left);
    printPostorder(r->right);
    cout << r->data << " ";
}`,
  hints: ['Same three lines as printInOrder(r) — only the position of the cout moves.', 'Pre: print, left, right. Post: left, right, print. The endl goes in the public method.', 'void BinTree::printPreorder(const TreeNode *r) const { if (!r) return; cout << r->data << " "; printPreorder(r->left); printPreorder(r->right); }'],
  tests: [{ name: 'sample tree', code: `    int a[] = {${T7.join(', ')}};\n    BinTree t(a, ${T7.length});\n    t.printPreorder();\n    t.printPostorder();\n` }, { name: 'full', code: `    int a[] = {${TB.join(', ')}};\n    BinTree t(a, ${TB.length});\n    t.printPreorder();\n    t.printPostorder();\n` }, { name: 'empty', code: '    BinTree t;\n    t.printPreorder();\n    t.printPostorder();\n' }] });

IT2({ id: 'tree-levelOrder', title: 'printLevelOrder()  (queue)', target: 'printLevelOrder',
  desc: 'Print the values level by level, left to right (breadth-first), each followed by a space, then <code>endl</code>. Use a queue of node pointers: <code>list&lt;TreeNode*&gt;</code> with <code>push_back</code> / <code>front</code> / <code>pop_front</code> works as one. No recursion needed.',
  stub: 'void BinTree::printLevelOrder() const\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::printLevelOrder() const
{
    list<TreeNode*> q;
    if (root != nullptr) q.push_back(root);
    while (!q.empty()) {
        TreeNode *p = q.front();
        q.pop_front();
        cout << p->data << " ";
        if (p->left != nullptr) q.push_back(p->left);
        if (p->right != nullptr) q.push_back(p->right);
    }
    cout << endl;
}`,
  hints: ['A queue gives you the nodes in the order they were discovered: a whole level before the next one.', 'Start with the root in the queue. Repeat: take the front, print it, enqueue its existing children (left first).', 'list<TreeNode*> q; if (root) q.push_back(root);\nwhile (!q.empty()) { TreeNode* p = q.front(); q.pop_front(); cout << p->data << " "; if (p->left) q.push_back(p->left); if (p->right) q.push_back(p->right); }'],
  tests: [btTest('sample tree', T7, 'printLevelOrder()'), btTest('full', TB, 'printLevelOrder()'), btTest('chain', TL, 'printLevelOrder()'), btTest('empty', [], 'printLevelOrder()')] });

IT2({ id: 'tree-countLeftChildren', title: 'countLeftChildren()', target: 'countLeftChildren',
  desc: 'Return how many nodes are the <b>left child</b> of their parent. Count at the parent: "do I have a left child?"',
  stub: 'int BinTree::countLeftChildren() const\n{\n    /* TODO */\n    return 0;\n}\n\nint BinTree::countLeftChildren(const TreeNode *r) const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: pub('int', 'countLeftChildren', '', 'countLeftChildren(root)') + C`

int BinTree::countLeftChildren(const TreeNode *r) const
{
    if (r == nullptr) return 0;
    int here = (r->left != nullptr) ? 1 : 0;
    return here + countLeftChildren(r->left) + countLeftChildren(r->right);
}`,
  hints: ['A node cannot see whether IT is a left child — but its parent can see whether it HAS one.', 'At each node: 1 if r->left exists, plus the counts of both subtrees.', 'if (!r) return 0; return (r->left ? 1 : 0) + countLeftChildren(r->left) + countLeftChildren(r->right);'],
  tests: [btTest('sample tree', T7, 'countLeftChildren()', { ret: true }), btTest('full', TB, 'countLeftChildren()', { ret: true }), btTest('left chain', TL, 'countLeftChildren()', { ret: true }), btTest('single', [5], 'countLeftChildren()', { ret: true })] });

IT2({ id: 'tree-levelWeightedSum', title: 'levelWeightedSum()', target: 'levelWeightedSum',
  desc: 'Return the sum of every value multiplied by its <b>level</b>, where the root is level 1, its children level 2, and so on. Pass the level DOWN as a parameter.',
  stub: 'int BinTree::levelWeightedSum() const\n{\n    /* TODO */\n    return 0;\n}\n\nint BinTree::levelWeightedSum(const TreeNode *r, int level) const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: pub('int', 'levelWeightedSum', '', 'levelWeightedSum(root, 1)') + C`

int BinTree::levelWeightedSum(const TreeNode *r, int level) const
{
    if (r == nullptr) return 0;
    return r->data * level + levelWeightedSum(r->left, level + 1) + levelWeightedSum(r->right, level + 1);
}`,
  hints: ['The public method starts the recursion with level 1.', 'Each node adds data * level; its children are one level deeper.', 'if (!r) return 0; return r->data * level + levelWeightedSum(r->left, level + 1) + levelWeightedSum(r->right, level + 1);'],
  tests: [btTest('sample tree', T7, 'levelWeightedSum()', { ret: true }), btTest('full', TB, 'levelWeightedSum()', { ret: true }), btTest('negative values', [-1, 2, -3, 4], 'levelWeightedSum()', { ret: true }), btTest('empty', [], 'levelWeightedSum()', { ret: true })] });

IT2({ id: 'tree-countEvenInner', title: 'countEvenInner()', target: 'countEvenInner',
  desc: 'Return how many <b>branch</b> nodes (nodes with at least one child) hold an <b>even</b> value. Leaves never count.',
  stub: 'int BinTree::countEvenInner() const\n{\n    /* TODO */\n    return 0;\n}\n\nint BinTree::countEvenInner(const TreeNode *r) const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: pub('int', 'countEvenInner', '', 'countEvenInner(root)') + C`

int BinTree::countEvenInner(const TreeNode *r) const
{
    if (r == nullptr || (r->left == nullptr && r->right == nullptr)) return 0;
    int here = (r->data % 2 == 0) ? 1 : 0;
    return here + countEvenInner(r->left) + countEvenInner(r->right);
}`,
  hints: ['Two things must be true for a node to count: it has a child, and data % 2 == 0.', 'Return 0 for both nullptr and leaves; otherwise (even ? 1 : 0) + both subtrees.', 'if (!r || (!r->left && !r->right)) return 0;\nreturn (r->data % 2 == 0) + countEvenInner(r->left) + countEvenInner(r->right);'],
  tests: [btTest('mixed', TW, 'countEvenInner()', { ret: true }), btTest('even leaves only', [1, 2, 4], 'countEvenInner()', { ret: true }), btTest('negative even', [-2, -4, 3, 7], 'countEvenInner()', { ret: true }), btTest('single even', [8], 'countEvenInner()', { ret: true })] });

IT2({ id: 'tree-printLeaves', title: 'printLeaves()', target: 'printLeaves',
  desc: 'Print the values of the leaves from left to right, each followed by a space, then <code>endl</code>. For an empty tree print <code>no leaves</code> and endl.',
  stub: 'void BinTree::printLeaves() const\n{\n    /* TODO */\n}\n\nvoid BinTree::printLeaves(const TreeNode *r) const\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::printLeaves() const
{
    if (root == nullptr) {
        cout << "no leaves" << endl;
        return;
    }
    printLeaves(root);
    cout << endl;
}

void BinTree::printLeaves(const TreeNode *r) const
{
    if (r == nullptr) return;
    if (r->left == nullptr && r->right == nullptr) {
        cout << r->data << " ";
        return;
    }
    printLeaves(r->left);
    printLeaves(r->right);
}`,
  hints: ['Visiting left before right gives left-to-right leaf order.', 'The empty-tree message belongs to the PUBLIC method (it runs once).', 'helper: if (!r) return; if (!r->left && !r->right) { cout << r->data << " "; return; } printLeaves(r->left); printLeaves(r->right);'],
  tests: [btTest('sample tree', T7, 'printLeaves()'), btTest('full', TB, 'printLeaves()'), btTest('empty', [], 'printLeaves()'), btTest('single', [5], 'printLeaves()')] });

IT2({ id: 'tree-toString', title: 'toString()', target: 'toString',
  desc: 'Return a string: <code>"empty"</code> for an empty tree, just the number for a leaf (<code>"7"</code>), and <code>"(data, left, right)"</code> for a branch, where an empty child is written <code>empty</code>. Example: <code>(3, (5, 1, empty), (2, 4, 6))</code>. Use <code>to_string(int)</code> and <code>+</code>.',
  stub: 'string BinTree::toString() const\n{\n    /* TODO */\n    return "";\n}\n\nstring BinTree::toString(const TreeNode *r) const\n{\n    /* TODO */\n    return "";\n}\n',
  sol: pub('string', 'toString', '', 'toString(root)') + C`

string BinTree::toString(const TreeNode *r) const
{
    if (r == nullptr) return "empty";
    if (r->left == nullptr && r->right == nullptr) return to_string(r->data);
    return "(" + to_string(r->data) + ", " + toString(r->left) + ", " + toString(r->right) + ")";
}`,
  hints: ['Three cases: nullptr → "empty", leaf → the number, branch → the parenthesised form that calls toString on both children.', 'Build the string with +: "(" + to_string(r->data) + ", " + ... + ")". The first operand must be a string (or a literal followed by a string).', 'return "(" + to_string(r->data) + ", " + toString(r->left) + ", " + toString(r->right) + ")";'],
  tests: [btTest('mixed', TU, 'toString()', { ret: true }), btTest('sample tree', T7, 'toString()', { ret: true }), btTest('empty', [], 'toString()', { ret: true }), btTest('leaf', [7], 'toString()', { ret: true }), btTest('one child', [1, -1, 2], 'toString()', { ret: true })] });

IT2({ id: 'tree-isBalanced', title: 'isBalanced()  (AVL condition)', target: 'isBalanced',
  desc: 'Return true if at EVERY node the heights of the two subtrees differ by at most 1 (the AVL condition; empty subtree height -1). Do it in one pass: the helper returns the height, or <b>-2</b> if it already found an unbalanced subtree.',
  stub: 'bool BinTree::isBalanced() const\n{\n    /* TODO */\n    return false;\n}\n\nint BinTree::balancedHeight(const TreeNode *r) const\n{\n    /* TODO */\n    return -1;\n}\n',
  sol: C`bool BinTree::isBalanced() const
{
    return balancedHeight(root) != -2;
}

int BinTree::balancedHeight(const TreeNode *r) const
{
    if (r == nullptr) return -1;
    int hl = balancedHeight(r->left);
    if (hl == -2) return -2;
    int hr = balancedHeight(r->right);
    if (hr == -2) return -2;
    if (hl - hr > 1 || hr - hl > 1) return -2;
    return 1 + (hl > hr ? hl : hr);
}`,
  hints: ['Checking only the root is not enough — every node must satisfy it. Calling height() at every node works but is O(n²).', 'Combine: compute both heights; if either is the "unbalanced" mark -2, pass -2 up; if they differ by more than 1, return -2; else the normal height.', 'int hl = balancedHeight(r->left); if (hl == -2) return -2; ... if (abs(hl - hr) > 1) return -2; return 1 + max(hl, hr);'],
  tests: [btTest('balanced', TB, 'isBalanced()', { ret: true }), btTest('root ok, inside not', [1, 2, 3, 4, -1, -1, -1, 5], 'isBalanced()', { ret: true }), btTest('chain', TL, 'isBalanced()', { ret: true }), btTest('sample tree', T7, 'isBalanced()', { ret: true }), btTest('empty', [], 'isBalanced()', { ret: true }), btTest('two nodes', [1, 2], 'isBalanced()', { ret: true })] });

IT2({ id: 'tree-isComplete', title: 'isComplete()', target: 'isComplete',
  desc: 'A binary tree is <i>complete</i> if every level is full except possibly the last, and the last level is filled from the left (the shape of a heap). Trick: number the nodes like an array (root 0, children 2i+1 and 2i+2). The tree is complete exactly when every node\'s number is &lt; n, the number of nodes.',
  stub: 'bool BinTree::isComplete() const\n{\n    /* TODO */\n    return false;\n}\n\nint BinTree::countNodes(const TreeNode *r) const\n{\n    /* TODO */\n    return 0;\n}\n\nbool BinTree::isComplete(const TreeNode *r, int index, int n) const\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`bool BinTree::isComplete() const
{
    return isComplete(root, 0, countNodes(root));
}

int BinTree::countNodes(const TreeNode *r) const
{
    if (r == nullptr) return 0;
    return 1 + countNodes(r->left) + countNodes(r->right);
}

bool BinTree::isComplete(const TreeNode *r, int index, int n) const
{
    if (r == nullptr) return true;
    if (index >= n) return false;
    return isComplete(r->left, 2 * index + 1, n) && isComplete(r->right, 2 * index + 2, n);
}`,
  hints: ['In a complete tree of n nodes, the array positions used are exactly 0 .. n-1. A gap pushes some node to a position >= n.', 'First count the nodes; then walk with the index: left child 2i+1, right child 2i+2; any node with index >= n → false.', 'if (!r) return true; if (index >= n) return false;\nreturn isComplete(r->left, 2*index+1, n) && isComplete(r->right, 2*index+2, n);'],
  tests: [btTest('heap-shaped', [1, 2, 3, 4, 5, 6], 'isComplete()', { ret: true }), btTest('gap on the left', [1, 2, 3, -1, 5], 'isComplete()', { ret: true }), btTest('full', TB, 'isComplete()', { ret: true }), btTest('last level from the right', [1, 2, 3, -1, -1, 6], 'isComplete()', { ret: true }), btTest('empty', [], 'isComplete()', { ret: true })] });

IT2({ id: 'tree-collapseSingles', title: 'collapseSingles()', target: 'collapseSingles',
  desc: 'Remove every node that has <b>exactly one child</b>: replace it by that child (repeat until no such node is left — chains of them disappear completely). Delete the removed nodes. Use <code>TreeNode *&amp;r</code>.',
  stub: 'void BinTree::collapseSingles()\n{\n    /* TODO */\n}\n\nvoid BinTree::collapseSingles(TreeNode *&r)\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::collapseSingles()
{
    collapseSingles(root);
}

void BinTree::collapseSingles(TreeNode *&r)
{
    if (r == nullptr) return;
    collapseSingles(r->left);
    collapseSingles(r->right);
    if ((r->left == nullptr) != (r->right == nullptr)) {      // exactly one child
        TreeNode *old = r;
        r = (r->left != nullptr) ? r->left : r->right;
        delete old;
    }
}`,
  hints: ['Tighten the children FIRST (post-order); then this node only needs one check.', 'Exactly one child: (r->left == nullptr) != (r->right == nullptr). Replace r by the existing child through the *& and delete the old node.', 'collapseSingles(r->left); collapseSingles(r->right);\nif ((r->left == nullptr) != (r->right == nullptr)) { TreeNode* old = r; r = r->left ? r->left : r->right; delete old; }'],
  tests: [btTest('sample tree', T7, 'collapseSingles()', { after: true }), btTest('chain collapses', TL, 'collapseSingles()', { after: true }), btTest('nothing to do', TB, 'collapseSingles()', { after: true }), btTest('root has one child', [1, -1, 2, -1, -1, 3, 4], 'collapseSingles()', { after: true })] });

IT2({ id: 'tree-fillToLevel', title: 'fillToLevel(n)', target: 'fillToLevel',
  desc: 'Add new nodes with value <b>-1</b> so that every level from 1 (the root) to <code>n</code> is full. Existing nodes stay where they are. (An empty tree becomes a full tree of -1s.)',
  stub: 'void BinTree::fillToLevel(int n)\n{\n    /* TODO */\n}\n\nvoid BinTree::fillToLevel(TreeNode *&r, int level, int n)\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::fillToLevel(int n)
{
    fillToLevel(root, 1, n);
}

void BinTree::fillToLevel(TreeNode *&r, int level, int n)
{
    if (level > n) return;
    if (r == nullptr) r = new TreeNode(-1);
    fillToLevel(r->left, level + 1, n);
    fillToLevel(r->right, level + 1, n);
}`,
  hints: ['Walk the levels 1..n; any missing spot on the way gets a new node. The *& lets you fill the empty spot directly.', 'Stop when level > n. Otherwise: create the node if r is nullptr, then recurse into both children with level + 1.', 'if (level > n) return; if (!r) r = new TreeNode(-1);\nfillToLevel(r->left, level + 1, n); fillToLevel(r->right, level + 1, n);'],
  tests: [btTest('fill to 3', T7.slice(0, 7), 'fillToLevel(3)', { after: true }), btTest('already full', TB, 'fillToLevel(2)', { after: true }), btTest('empty to 2', [], 'fillToLevel(2)', { after: true }), btTest('n = 0', [5], 'fillToLevel(0)', { after: true })] });

IT2({ id: 'tree-prunePathSum', title: 'prunePathSum(max)', target: 'prunePathSum',
  desc: 'Remove nodes so that the sum of the values on the path from the root to ANY node is at most <code>max</code>: when a node makes the running sum exceed <code>max</code>, remove that node together with its whole subtree (delete all of them).',
  stub: 'void BinTree::prunePathSum(int max)\n{\n    /* TODO */\n}\n\nvoid BinTree::prunePathSum(TreeNode *&r, int max)\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::prunePathSum(int max)
{
    prunePathSum(root, max);
}

void BinTree::prunePathSum(TreeNode *&r, int max)
{
    if (r == nullptr) return;
    if (r->data > max) {
        destroy(r);           // given: deletes the whole subtree
        r = nullptr;
        return;
    }
    prunePathSum(r->left, max - r->data);
    prunePathSum(r->right, max - r->data);
}`,
  hints: ['Pass DOWN what is still allowed: going below a node, the budget shrinks by its value.', 'If r->data is more than the remaining budget, the whole subtree goes: destroy(r) (given) and r = nullptr through the *&.', 'if (!r) return; if (r->data > max) { destroy(r); r = nullptr; return; }\nprunePathSum(r->left, max - r->data); prunePathSum(r->right, max - r->data);'],
  tests: [btTest('cut deep', TU, 'prunePathSum(9)', { after: true }), btTest('negatives help', [2, -5, 6, 8, 9], 'prunePathSum(6)', { after: true }), btTest('root too big', [10, 1, 2], 'prunePathSum(5)', { after: true }), btTest('nothing removed', TB, 'prunePathSum(1000)', { after: true })] });

IT2({ id: 'tree-copy', title: 'BinTree(const BinTree& other)  deep copy', target: ['BinTree', 'copy'],
  desc: 'Write the copy constructor: the new tree gets its OWN copy of every node (same shape, same values). The helper <code>copy(r)</code> returns a pointer to a copy of the subtree rooted at r. A shallow copy (<code>root = other.root</code>) makes both destructors delete the same nodes.',
  stub: 'BinTree::BinTree(const BinTree& other)\n{\n    /* TODO */\n}\n\nTreeNode* BinTree::copy(const TreeNode *r) const\n{\n    /* TODO */\n    return nullptr;\n}\n',
  sol: C`BinTree::BinTree(const BinTree& other)
{
    root = copy(other.root);
}

TreeNode* BinTree::copy(const TreeNode *r) const
{
    if (r == nullptr) return nullptr;
    return new TreeNode(r->data, copy(r->left), copy(r->right));
}`,
  hints: ['A copy of an empty subtree is nullptr; a copy of a node is a NEW node whose children are copies of the children.', 'The two-child constructor builds it in one line: new TreeNode(r->data, copy(r->left), copy(r->right)).', 'BinTree::BinTree(const BinTree& other) { root = copy(other.root); }'],
  tests: [
    { name: 'copy survives the original', code: `    int a[] = {${T7.join(', ')}};\n    BinTree *t = new BinTree(a, ${T7.length});\n    BinTree c(*t);\n    delete t;\n    cout << "copy: "; c.printInOrder();\n    c.printSideways();\n` },
    { name: 'both print the same', code: `    int a[] = {${TB.join(', ')}};\n    BinTree t(a, ${TB.length});\n    BinTree c(t);\n    t.printInOrder();\n    c.printInOrder();\n` },
    { name: 'empty', code: '    BinTree t;\n    BinTree c(t);\n    cout << "copy: "; c.printInOrder();\n' }] });

IT2({ id: 'tree-diameter', title: 'diameter()', target: 'diameter',
  desc: 'Return the number of edges on the longest path between ANY two nodes (the path does not have to pass the root). Empty tree or a single node: 0. One pass: the helper returns the height and updates <code>best</code> with <code>height(left) + height(right) + 2</code> at every node.',
  stub: 'int BinTree::diameter() const\n{\n    /* TODO */\n    return 0;\n}\n\nint BinTree::diameter(const TreeNode *r, int &best) const\n{\n    /* TODO */\n    return -1;\n}\n',
  sol: C`int BinTree::diameter() const
{
    int best = 0;
    diameter(root, best);
    return best;
}

int BinTree::diameter(const TreeNode *r, int &best) const
{
    if (r == nullptr) return -1;
    int hl = diameter(r->left, best);
    int hr = diameter(r->right, best);
    if (hl + hr + 2 > best) best = hl + hr + 2;   // longest path that bends at r
    return 1 + (hl > hr ? hl : hr);
}`,
  hints: ['The longest path "bends" at some node: it goes down the left side and down the right side of that node.', 'Through node r that path has (height(left) + 1) + (height(right) + 1) edges — with height(nullptr) = -1 a missing side adds 0.', 'int hl = diameter(r->left, best), hr = diameter(r->right, best);\nif (hl + hr + 2 > best) best = hl + hr + 2;\nreturn 1 + max(hl, hr);'],
  tests: [btTest('through the root', TB, 'diameter()', { ret: true }), btTest('not through the root', [1, 2, -1, 3, 4, -1, -1, 5, -1, -1, 6], 'diameter()', { ret: true }), btTest('chain', TL, 'diameter()', { ret: true }), btTest('single', [5], 'diameter()', { ret: true }), btTest('empty', [], 'diameter()', { ret: true })] });

// ============================================================
//  More SortedTree exercises
// ============================================================
FAM('bst-more', 'Binary search tree: more', 'algo', 'Building a balanced tree from sorted data, collecting values into a std::list, removing extremes, copying with the rule of three.');
const ST2 = (o) => ST(Object.assign({ fam: 'bst-more' }, o));

ST2({ id: 'bst-buildBalanced', title: 'buildBalanced(sorted array)', target: 'buildBalanced',
  desc: 'The tree is empty. Build a balanced BST from the sorted array <code>a[0..n-1]</code>: the root is <code>a[(lo + hi) / 2]</code>, the left subtree is built from the part before it, the right subtree from the part after it.',
  stub: 'void SortedTree::buildBalanced(const int a[], int n)\n{\n    /* TODO */\n}\n\nTreeNode* SortedTree::buildBalanced(const int a[], int lo, int hi)\n{\n    /* TODO */\n    return nullptr;\n}\n',
  sol: C`void SortedTree::buildBalanced(const int a[], int n)
{
    root = buildBalanced(a, 0, n - 1);
}

TreeNode* SortedTree::buildBalanced(const int a[], int lo, int hi)
{
    if (lo > hi) return nullptr;
    int mid = (lo + hi) / 2;
    return new TreeNode(a[mid], buildBalanced(a, lo, mid - 1), buildBalanced(a, mid + 1, hi));
}`,
  hints: ['Recursion on the index range [lo, hi]: an empty range (lo > hi) is an empty subtree.', 'mid = (lo + hi) / 2 becomes the node; [lo, mid-1] builds its left subtree, [mid+1, hi] its right subtree.', 'if (lo > hi) return nullptr; int mid = (lo + hi) / 2;\nreturn new TreeNode(a[mid], buildBalanced(a, lo, mid - 1), buildBalanced(a, mid + 1, hi));'],
  tests: [7, 10, 1, 2].map(n => ({ name: n + ' values', code: `    int a[] = {${[...Array(n).keys()].map(i => (i + 1) * 10).join(', ')}};\n    SortedTree t;\n    t.buildBalanced(a, ${n});\n    cout << "in-order: "; t.print();\n    t.printSideways();\n` })) });

ST2({ id: 'bst-removeMin', title: 'removeMin()', target: 'removeMin',
  desc: 'Remove the smallest value (no effect on an empty tree). The minimum never has a left child, so it is replaced by its RIGHT child. Delete the node.',
  stub: 'void SortedTree::removeMin()\n{\n    /* TODO */\n}\n\nvoid SortedTree::removeMin(TreeNode *&r)\n{\n    /* TODO */\n}\n',
  sol: C`void SortedTree::removeMin()
{
    removeMin(root);
}

void SortedTree::removeMin(TreeNode *&r)
{
    if (r == nullptr) return;
    if (r->left != nullptr) {
        removeMin(r->left);
    } else {
        TreeNode *old = r;
        r = r->right;           // may be nullptr
        delete old;
    }
}`,
  hints: ['Go left while you can. The node with no left child is the minimum.', 'Replace it by its right subtree through the *& (r = r->right), then delete the old node — save it first.', 'if (!r) return; if (r->left) removeMin(r->left); else { TreeNode* old = r; r = r->right; delete old; }'],
  tests: [stTest('min is a leaf', B2, 'removeMin()', { after: true }), stTest('min has a right child', [50, 20, 60, 30, 25], 'removeMin()', { after: true }), stTest('root is the min', [5, 8, 7, 9], 'removeMin()', { after: true }), stTest('until empty', [2, 1], ['removeMin()', 'removeMin()', 'removeMin()'], { after: true })] });

ST2({ id: 'bst-toList', title: 'toList(list<int>& out)', target: 'toList',
  desc: 'Append every value to <code>out</code> in increasing order (an in-order walk with <code>out.push_back</code>).',
  stub: 'void SortedTree::toList(list<int>& out)\n{\n    /* TODO */\n}\n\nvoid SortedTree::toList(TreeNode *r, list<int>& out)\n{\n    /* TODO */\n}\n',
  sol: C`void SortedTree::toList(list<int>& out)
{
    toList(root, out);
}

void SortedTree::toList(TreeNode *r, list<int>& out)
{
    if (r == nullptr) return;
    toList(r->left, out);
    out.push_back(r->data);
    toList(r->right, out);
}`,
  hints: ['In-order on a BST gives increasing order.', 'Pass the list BY REFERENCE down the recursion so every call appends to the same list.', 'if (!r) return; toList(r->left, out); out.push_back(r->data); toList(r->right, out);'],
  tests: [B2, [3, 1, 2], []].map((v, i) => ({ name: ['sample tree', 'small', 'empty'][i], code: `    SortedTree t;\n${v.length ? `    int a[] = {${v.join(', ')}};\n    for (int i = 0; i < ${v.length}; i++) t.add(a[i]);\n` : ''}    list<int> out;\n    out.push_back(-1);\n    t.toList(out);\n    cout << out.size() << ":";\n    for (list<int>::iterator it = out.begin(); it != out.end(); ++it) cout << " " << *it;\n    cout << endl;\n` })) });

ST2({ id: 'bst-rangeList', title: 'rangeList(lo, hi)', target: 'rangeList',
  desc: 'Return a <code>list&lt;int&gt;</code> of the values <code>v</code> with <code>lo &lt;= v &lt;= hi</code>, in increasing order. Visit only the subtrees that can contain such values.',
  stub: 'list<int> SortedTree::rangeList(int lo, int hi)\n{\n    list<int> out;\n    /* TODO */\n    return out;\n}\n\nvoid SortedTree::rangeList(TreeNode *r, int lo, int hi, list<int>& out)\n{\n    /* TODO */\n}\n',
  sol: C`list<int> SortedTree::rangeList(int lo, int hi)
{
    list<int> out;
    rangeList(root, lo, hi, out);
    return out;
}

void SortedTree::rangeList(TreeNode *r, int lo, int hi, list<int>& out)
{
    if (r == nullptr) return;
    if (r->data > lo) rangeList(r->left, lo, hi, out);       // smaller values may still be >= lo
    if (r->data >= lo && r->data <= hi) out.push_back(r->data);
    if (r->data < hi) rangeList(r->right, lo, hi, out);
}`,
  hints: ['In-order keeps the result sorted; prune instead of visiting everything.', 'Go left only if this value is > lo; take this value if it is in range; go right only if it is < hi.', 'if (r->data > lo) rangeList(r->left, ...); if (lo <= r->data && r->data <= hi) out.push_back(r->data); if (r->data < hi) rangeList(r->right, ...);'],
  tests: [[25, 70], [20, 50], [42, 49], [0, 100]].map(([lo, hi]) => ({ name: `[${lo}, ${hi}]`, code: `    SortedTree t;\n    int a[] = {${B2.join(', ')}};\n    for (int i = 0; i < ${B2.length}; i++) t.add(a[i]);\n    list<int> r = t.rangeList(${lo}, ${hi});\n    cout << r.size() << ":";\n    for (list<int>::iterator it = r.begin(); it != r.end(); ++it) cout << " " << *it;\n    cout << endl;\n` })) });

ST2({ id: 'bst-depthOf', title: 'depthOf(value) / printPath(value)', target: ['depthOf', 'printPath'],
  desc: '<code>depthOf</code>: the depth of <code>value</code> (root 0), or -1 if it is not in the tree. <code>printPath</code>: print the values you meet walking from the root towards <code>value</code> (stop at it, or when you fall off the tree), separated by spaces, then endl. Both are loops — no recursion needed.',
  stub: 'int SortedTree::depthOf(int value)\n{\n    /* TODO */\n    return -1;\n}\n\nvoid SortedTree::printPath(int value)\n{\n    /* TODO */\n}\n',
  sol: C`int SortedTree::depthOf(int value)
{
    int d = 0;
    TreeNode *r = root;
    while (r != nullptr) {
        if (value == r->data) return d;
        r = (value < r->data) ? r->left : r->right;
        d++;
    }
    return -1;
}

void SortedTree::printPath(int value)
{
    TreeNode *r = root;
    while (r != nullptr) {
        cout << r->data << " ";
        if (value == r->data) break;
        r = (value < r->data) ? r->left : r->right;
    }
    cout << endl;
}`,
  hints: ['One walk from the root: compare, go left or right, count the steps.', 'depthOf: return the counter when found; -1 after falling off. printPath: print BEFORE deciding to stop or move.', 'while (r) { if (value == r->data) return d; r = value < r->data ? r->left : r->right; d++; } return -1;'],
  tests: [stTest('present', B2, ['depthOf(41)', 'depthOf(32)', 'depthOf(91)'], { ret: true }), stTest('missing', B2, ['depthOf(30)', 'depthOf(100)'], { ret: true }), stTest('paths', B2, ['printPath(32)', 'printPath(99)', 'printPath(60)']), stTest('empty', [], ['printPath(5)'])] });

ST2({ id: 'bst-secondLargest', title: 'secondLargest()', target: 'secondLargest',
  desc: 'Return the second largest value (precondition: at least 2 values). Careful: the largest node may have a LEFT subtree — then the answer is the maximum of that subtree; otherwise it is the parent of the largest.',
  stub: 'int SortedTree::secondLargest()\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int SortedTree::secondLargest()
{
    TreeNode *parent = nullptr, *r = root;
    while (r->right != nullptr) {
        parent = r;
        r = r->right;
    }
    if (r->left != nullptr) {          // the largest has a left subtree: its max
        r = r->left;
        while (r->right != nullptr) r = r->right;
        return r->data;
    }
    return parent->data;
}`,
  hints: ['Walk right to the largest node, remembering its parent.', 'Two cases: largest has a left subtree → max of that subtree; otherwise → the parent.', 'while (r->right) { parent = r; r = r->right; }\nif (r->left) { r = r->left; while (r->right) r = r->right; return r->data; }\nreturn parent->data;'],
  tests: [stTest('largest is a leaf', B1, ['secondLargest()'], { ret: true }), stTest('largest has a left child', [50, 30, 80, 70, 75], ['secondLargest()'], { ret: true }), stTest('root is the largest', [50, 30, 40], ['secondLargest()'], { ret: true }), stTest('two values', [1, 2], ['secondLargest()'], { ret: true })] });

ST2({ id: 'bst-closest', title: 'closest(value)', target: 'closest',
  desc: 'Return the value in the tree nearest to <code>value</code> (on a tie, the smaller one). Precondition: the tree is not empty. One walk from the root is enough: the answer lies on the search path.',
  stub: 'int SortedTree::closest(int value)\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int SortedTree::closest(int value)
{
    int best = root->data;
    TreeNode *r = root;
    while (r != nullptr) {
        int d = r->data - value, bd = best - value;
        if (d < 0) d = -d;
        if (bd < 0) bd = -bd;
        if (d < bd || (d == bd && r->data < best)) best = r->data;
        if (value == r->data) break;
        r = (value < r->data) ? r->left : r->right;
    }
    return best;
}`,
  hints: ['Every node on the path towards value is a candidate; nodes off the path are always farther.', 'Keep best; at each node compare |r->data - value| with |best - value| (tie → the smaller value), then move left or right.', 'if (d < bd || (d == bd && r->data < best)) best = r->data;'],
  tests: [stTest('between', B2, ['closest(30)', 'closest(45)', 'closest(62)'], { ret: true }), stTest('tie → smaller', [10, 20], ['closest(15)'], { ret: true }), stTest('exact / outside', B2, ['closest(50)', 'closest(-5)', 'closest(500)'], { ret: true })] });

ST2({ id: 'bst-rule3', title: 'copy constructor + operator=', target: ['SortedTree', 'operator=', 'copy'],
  desc: 'Write the copy constructor and the assignment operator. Both must produce an independent tree with the SAME SHAPE (copy node by node — do not re-add the values in some other order). <code>operator=</code> must free the old nodes first (use the given <code>destroy</code>), handle self-assignment, and return <code>*this</code>.',
  stub: 'SortedTree::SortedTree(const SortedTree& other)\n{\n    /* TODO */\n}\n\nSortedTree& SortedTree::operator=(const SortedTree& rhs)\n{\n    /* TODO */\n    return *this;\n}\n\nTreeNode* SortedTree::copy(TreeNode *r)\n{\n    /* TODO */\n    return nullptr;\n}\n',
  sol: C`SortedTree::SortedTree(const SortedTree& other)
{
    root = copy(other.root);
}

SortedTree& SortedTree::operator=(const SortedTree& rhs)
{
    if (this != &rhs) {
        destroy(root);
        root = copy(rhs.root);
    }
    return *this;
}

TreeNode* SortedTree::copy(TreeNode *r)
{
    if (r == nullptr) return nullptr;
    return new TreeNode(r->data, copy(r->left), copy(r->right));
}`,
  hints: ['copy(r) returns a new node with the same data whose children are copies of r\'s children.', 'operator=: if (this != &rhs) { destroy(root); root = copy(rhs.root); } return *this;  — without the check, t = t destroys the very nodes it is about to copy.', 'Copy constructor: root = copy(other.root); — there is no old tree to free in a constructor.'],
  tests: [
    { name: 'copy is independent', code: `    SortedTree t;\n    int a[] = {${B2.join(', ')}};\n    for (int i = 0; i < ${B2.length}; i++) t.add(a[i]);\n    SortedTree c(t);\n    c.add(30);\n    t.add(5);\n    cout << "t: "; t.print();\n    cout << "c: "; c.print();\n    c.printSideways();\n` },
    { name: 'assignment replaces', code: `    SortedTree t, u;\n    int a[] = {${B1.join(', ')}};\n    for (int i = 0; i < ${B1.length}; i++) t.add(a[i]);\n    u.add(1); u.add(2);\n    u = t;\n    t.add(99);\n    cout << "u: "; u.print();\n    u.printSideways();\n` },
    { name: 'self-assignment', code: `    SortedTree t;\n    t.add(2); t.add(1); t.add(3);\n    t = t;\n    cout << "t: "; t.print();\n` },
    { name: 'copy of empty, chained =', code: `    SortedTree e, a, b;\n    a.add(4);\n    SortedTree c(e);\n    b = a = e;\n    cout << "c: "; c.print();\n    cout << "a: "; a.print();\n    cout << "b: "; b.print();\n` }] });
// ================= iterative trees + harder tree algorithms (BinTree) =================

const TZ = [1, 2, 3, 4, 5, 6, 7, 8, 9, -1, 10, -1, -1, 11, 12];      // uneven, 4 levels
const TR = [10, -1, 20, -1, -1, -1, 30];                             // right chain
const TP = [5, 4, 8, 11, -1, 13, 4, 7, 2, -1, -1, -1, -1, 5, 1];    // the classic path-sum tree
const TSYM = [1, 2, 2, 3, 4, 4, 3];                                  // symmetric
const TASY = [1, 2, 2, -1, 3, -1, 3];                                // not symmetric (same values)

// ---------------------------------------------------------------- iterative
FAM('tree-iter', 'Binary tree: iterative (std::stack / std::queue)', 'algo', 'No recursion: you keep the "to do" list yourself. A stack gives depth-first order (pre/in/post), a queue gives level order. Counting the queue size at the start of a level lets you handle one level at a time.');
const ITI = (o) => BT(Object.assign({ fam: 'tree-iter', checks: { noRecursion: true } }, o));

ITI({ id: 'iter-inorder', title: 'printInOrderIterative()', target: 'printInOrderIterative',
  desc: 'Print the values <b>in-order</b> (left, node, right), each followed by a space, then <code>endl</code> — <b>without recursion</b>. Use a <code>std::stack&lt;const TreeNode*&gt;</code>.',
  stub: 'void BinTree::printInOrderIterative() const\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::printInOrderIterative() const
{
    stack<const TreeNode*> s;
    const TreeNode *p = root;
    while (p != NULL || !s.empty()) {
        while (p != NULL) {            // go as far left as possible, remembering the path
            s.push(p);
            p = p->left;
        }
        p = s.top();
        s.pop();
        cout << p->data << " ";
        p = p->right;                  // then the right subtree of the node just printed
    }
    cout << endl;
}`,
  hints: ['The stack replaces the call stack: it holds the nodes whose left side you are still visiting.', 'Loop: push p and walk left until NULL; then pop one node, print it, and continue from its RIGHT child.', 'while (p || !s.empty()) { while (p) { s.push(p); p = p->left; } p = s.top(); s.pop(); cout << p->data << " "; p = p->right; }'],
  tests: [btTest('sample tree', T7, 'printInOrderIterative()'), btTest('uneven', TZ, 'printInOrderIterative()'), btTest('left chain', TL, 'printInOrderIterative()'), btTest('right chain', TR, 'printInOrderIterative()'), btTest('empty', [], 'printInOrderIterative()')] });

ITI({ id: 'iter-preorder', title: 'printPreorderIterative()', target: 'printPreorderIterative',
  desc: 'Print the values in <b>pre-order</b> (node, left, right), each followed by a space, then <code>endl</code> — without recursion, with one <code>std::stack</code>.',
  stub: 'void BinTree::printPreorderIterative() const\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::printPreorderIterative() const
{
    stack<const TreeNode*> s;
    if (root != NULL) s.push(root);
    while (!s.empty()) {
        const TreeNode *p = s.top();
        s.pop();
        cout << p->data << " ";
        if (p->right != NULL) s.push(p->right);   // right first, so that left comes out first
        if (p->left != NULL) s.push(p->left);
    }
    cout << endl;
}`,
  hints: ['Pop a node, print it, then push its children — the stack decides what comes next.', 'A stack is LIFO: to visit LEFT before right you must push the RIGHT child first.', 'if (root) s.push(root);\nwhile (!s.empty()) { p = s.top(); s.pop(); print; if (p->right) s.push(p->right); if (p->left) s.push(p->left); }'],
  tests: [btTest('sample tree', T7, 'printPreorderIterative()'), btTest('uneven', TZ, 'printPreorderIterative()'), btTest('right chain', TR, 'printPreorderIterative()'), btTest('empty', [], 'printPreorderIterative()')] });

ITI({ id: 'iter-postorder', title: 'printPostorderIterative()', target: 'printPostorderIterative',
  desc: 'Print the values in <b>post-order</b> (left, right, node), each followed by a space, then <code>endl</code> — without recursion. (Hint-level idea: two stacks.)',
  stub: 'void BinTree::printPostorderIterative() const\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::printPostorderIterative() const
{
    stack<const TreeNode*> s1, s2;
    if (root != NULL) s1.push(root);
    while (!s1.empty()) {               // produces node, right, left ... in s2
        const TreeNode *p = s1.top();
        s1.pop();
        s2.push(p);
        if (p->left != NULL) s1.push(p->left);
        if (p->right != NULL) s1.push(p->right);
    }
    while (!s2.empty()) {               // reversed: left, right, node
        cout << s2.top()->data << " ";
        s2.pop();
    }
    cout << endl;
}`,
  hints: ['Post-order (L, R, N) is the REVERSE of the order N, R, L — and N, R, L is easy: it is pre-order with the children swapped.', 'Stack 1 produces N, R, L (push left, then right). Instead of printing, push every popped node onto stack 2; at the end stack 2 pops in L, R, N order.', 'while (!s1.empty()) { p = s1.top(); s1.pop(); s2.push(p); if (p->left) s1.push(p->left); if (p->right) s1.push(p->right); }\nthen pop and print all of s2.'],
  tests: [btTest('sample tree', T7, 'printPostorderIterative()'), btTest('uneven', TZ, 'printPostorderIterative()'), btTest('left chain', TL, 'printPostorderIterative()'), btTest('empty', [], 'printPostorderIterative()')] });

ITI({ id: 'iter-levels', title: 'printLevels()', target: 'printLevels',
  desc: 'Print the tree level by level: <b>each level on its own line</b>, left to right, every value followed by a space. Nothing for an empty tree. Use a <code>std::queue</code>.',
  stub: 'void BinTree::printLevels() const\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::printLevels() const
{
    queue<const TreeNode*> q;
    if (root != NULL) q.push(root);
    while (!q.empty()) {
        int n = q.size();               // exactly the nodes of the current level
        for (int i = 0; i < n; i++) {
            const TreeNode *p = q.front();
            q.pop();
            cout << p->data << " ";
            if (p->left != NULL) q.push(p->left);
            if (p->right != NULL) q.push(p->right);
        }
        cout << endl;
    }
}`,
  hints: ['Plain BFS prints everything on one line. You need to know where one level ends.', 'At the start of each round the queue holds exactly one whole level: remember n = q.size() and process exactly n nodes, then endl.', 'while (!q.empty()) { int n = q.size(); for (int i = 0; i < n; i++) { pop, print, push children } cout << endl; }'],
  tests: [btTest('sample tree', T7, 'printLevels()'), btTest('uneven', TZ, 'printLevels()'), btTest('single', [7], 'printLevels()'), btTest('empty', [], 'printLevels()')] });

ITI({ id: 'iter-maxWidth', title: 'maxWidth()', target: 'maxWidth',
  desc: 'Return the largest number of nodes on a single level (0 for an empty tree). No recursion.',
  stub: 'int BinTree::maxWidth() const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int BinTree::maxWidth() const
{
    queue<const TreeNode*> q;
    if (root != NULL) q.push(root);
    int best = 0;
    while (!q.empty()) {
        int n = q.size();
        if (n > best) best = n;
        for (int i = 0; i < n; i++) {
            const TreeNode *p = q.front();
            q.pop();
            if (p->left != NULL) q.push(p->left);
            if (p->right != NULL) q.push(p->right);
        }
    }
    return best;
}`,
  hints: ['Same level-by-level BFS as printLevels.', 'The width of a level is the queue size at the start of that level.', 'while (!q.empty()) { int n = q.size(); best = max(best, n); for n times: pop + push children; }'],
  tests: [btTest('sample tree', T7, 'maxWidth()', { ret: true }), btTest('uneven', TZ, 'maxWidth()', { ret: true }), btTest('full', TB, 'maxWidth()', { ret: true }), btTest('chain', TL, 'maxWidth()', { ret: true }), btTest('empty', [], 'maxWidth()', { ret: true })] });

ITI({ id: 'iter-zigzag', title: 'printZigzag()', target: 'printZigzag',
  desc: 'Print all values on <b>one line</b> in zigzag level order: level 0 left→right, level 1 right→left, level 2 left→right, … Each value followed by a space, then <code>endl</code>. No recursion.',
  stub: 'void BinTree::printZigzag() const\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::printZigzag() const
{
    queue<const TreeNode*> q;
    if (root != NULL) q.push(root);
    bool leftToRight = true;
    while (!q.empty()) {
        int n = q.size();
        stack<int> rev;                 // collects a right-to-left level
        for (int i = 0; i < n; i++) {
            const TreeNode *p = q.front();
            q.pop();
            if (leftToRight) cout << p->data << " ";
            else rev.push(p->data);
            if (p->left != NULL) q.push(p->left);
            if (p->right != NULL) q.push(p->right);
        }
        while (!rev.empty()) {
            cout << rev.top() << " ";
            rev.pop();
        }
        leftToRight = !leftToRight;
    }
    cout << endl;
}`,
  hints: ['Do the usual level-by-level BFS; only the PRINT order of every second level changes.', 'For a right-to-left level, push the values onto a std::stack<int> while you walk the level, and pop-print them after the level.', 'bool ltr = true; per level: if (ltr) print now else rev.push(data); after the level pop-print rev; ltr = !ltr;'],
  tests: [btTest('sample tree', T7, 'printZigzag()'), btTest('uneven', TZ, 'printZigzag()'), btTest('full', TB, 'printZigzag()'), btTest('empty', [], 'printZigzag()')] });

ITI({ id: 'iter-rightView', title: 'printRightView()', target: 'printRightView',
  desc: 'Print what you see standing on the right of the tree: the <b>last node of every level</b>, top to bottom, on one line (value + space), then <code>endl</code>. No recursion.',
  stub: 'void BinTree::printRightView() const\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::printRightView() const
{
    queue<const TreeNode*> q;
    if (root != NULL) q.push(root);
    while (!q.empty()) {
        int n = q.size();
        for (int i = 0; i < n; i++) {
            const TreeNode *p = q.front();
            q.pop();
            if (i == n - 1) cout << p->data << " ";
            if (p->left != NULL) q.push(p->left);
            if (p->right != NULL) q.push(p->right);
        }
    }
    cout << endl;
}`,
  hints: ['It is not "follow right pointers": a left node is visible when its level has nothing further right (try the sample tree).', 'Level-by-level BFS; inside a level, the node with i == n - 1 is the rightmost one.', 'for (int i = 0; i < n; i++) { p = pop; if (i == n - 1) print; push children; }'],
  tests: [btTest('sample tree', T7, 'printRightView()'), btTest('uneven', TZ, 'printRightView()'), btTest('left chain', TL, 'printRightView()'), btTest('empty', [], 'printRightView()')] });

ITI({ id: 'iter-minDepth', title: 'minDepth()', target: 'minDepth',
  desc: 'Return the number of nodes on the <b>shortest root-to-leaf path</b> (a single node: 1, empty tree: 0). Use BFS and stop at the first leaf you meet. No recursion.',
  stub: 'int BinTree::minDepth() const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int BinTree::minDepth() const
{
    if (root == NULL) return 0;
    queue<const TreeNode*> q;
    q.push(root);
    int level = 1;
    while (!q.empty()) {
        int n = q.size();
        for (int i = 0; i < n; i++) {
            const TreeNode *p = q.front();
            q.pop();
            if (p->left == NULL && p->right == NULL) return level;   // first leaf = shallowest
            if (p->left != NULL) q.push(p->left);
            if (p->right != NULL) q.push(p->right);
        }
        level++;
    }
    return level;
}`,
  hints: ['BFS visits the levels in order, so the FIRST leaf it meets is on the shallowest level.', 'Count levels (queue size per level, level++ after each). A node with no children ends the search.', 'per level: for n nodes { p = pop; if (!p->left && !p->right) return level; push children; } level++;'],
  tests: [btTest('sample tree', T7, 'minDepth()', { ret: true }), btTest('uneven', TZ, 'minDepth()', { ret: true }), btTest('chain', TL, 'minDepth()', { ret: true }), btTest('single', [3], 'minDepth()', { ret: true }), btTest('empty', [], 'minDepth()', { ret: true })] });

ITI({ id: 'iter-isComplete', title: 'isCompleteIterative()', target: 'isCompleteIterative',
  desc: 'Return true if the tree is <b>complete</b> (every level full except possibly the last, which is filled from the left). Empty tree: true. Use a queue — and also push the NULL children. No recursion.',
  stub: 'bool BinTree::isCompleteIterative() const\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`bool BinTree::isCompleteIterative() const
{
    queue<const TreeNode*> q;
    q.push(root);
    bool seenGap = false;
    while (!q.empty()) {
        const TreeNode *p = q.front();
        q.pop();
        if (p == NULL) {
            seenGap = true;            // from now on only NULLs may follow
        } else {
            if (seenGap) return false; // a real node after a hole
            q.push(p->left);
            q.push(p->right);
        }
    }
    return true;
}`,
  hints: ['In level order, a complete tree is "all real nodes first, then only holes".', 'Push the children even when they are NULL. Once you pop a NULL, remember it; popping a real node after that means it is not complete.', 'if (p == NULL) seenGap = true; else { if (seenGap) return false; q.push(p->left); q.push(p->right); }'],
  tests: [btTest('full', TB, 'isCompleteIterative()', { ret: true }), btTest('last level from the left', [1, 2, 3, 4, 5, 6], 'isCompleteIterative()', { ret: true }), btTest('hole in the middle', [1, 2, 3, 4, -1, 6], 'isCompleteIterative()', { ret: true }), btTest('sample tree', T7, 'isCompleteIterative()', { ret: true }), btTest('left chain of 3', [1, 2, -1, 3], 'isCompleteIterative()', { ret: true }), btTest('empty', [], 'isCompleteIterative()', { ret: true })] });

ITI({ id: 'iter-countLeaves', title: 'countLeavesIterative()', target: 'countLeavesIterative',
  desc: 'Return the number of leaves — <b>without recursion</b> (any traversal with a stack or a queue).',
  stub: 'int BinTree::countLeavesIterative() const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int BinTree::countLeavesIterative() const
{
    int count = 0;
    stack<const TreeNode*> s;
    if (root != NULL) s.push(root);
    while (!s.empty()) {
        const TreeNode *p = s.top();
        s.pop();
        if (p->left == NULL && p->right == NULL) count++;
        if (p->left != NULL) s.push(p->left);
        if (p->right != NULL) s.push(p->right);
    }
    return count;
}`,
  hints: ['Any traversal visits every node once; just count the leaves while visiting.', 'Stack (or queue) of nodes: pop one, check if it is a leaf, push its non-NULL children.', 'if (root) s.push(root); while (!s.empty()) { p = pop; if (!p->left && !p->right) count++; push children; }'],
  tests: [btTest('sample tree', T7, 'countLeavesIterative()', { ret: true }), btTest('uneven', TZ, 'countLeavesIterative()', { ret: true }), btTest('chain', TL, 'countLeavesIterative()', { ret: true }), btTest('empty', [], 'countLeavesIterative()', { ret: true })] });

// ---------------------------------------------------------------- harder (exam level)
FAM('tree-hard', 'Binary tree: harder algorithms (BinTree)', 'algo', 'Exam-level: carry a value DOWN (path so far), bring two answers UP (found + result), work on two trees at once, or rebuild the links with *&. Write the helper signature in your head first: what does it need from the parent, what does it give back?');
const ITH = (o) => BT(Object.assign({ fam: 'tree-hard' }, o));

ITH({ id: 'hard-maxPathSum', title: 'maxPathSum()', target: 'maxPathSum',
  desc: 'Return the <b>largest root-to-leaf sum</b>. The tree is not empty. Careful: a node with one child is not a leaf — the path must continue into the child that exists. Values can be negative.',
  stub: 'int BinTree::maxPathSum() const\n{\n    /* TODO */\n    return 0;\n}\n\nint BinTree::maxPathSum(const TreeNode *r) const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int BinTree::maxPathSum() const
{
    return maxPathSum(root);
}

int BinTree::maxPathSum(const TreeNode *r) const
{
    if (r->left == NULL && r->right == NULL) return r->data;
    if (r->left == NULL) return r->data + maxPathSum(r->right);
    if (r->right == NULL) return r->data + maxPathSum(r->left);
    int a = maxPathSum(r->left), b = maxPathSum(r->right);
    return r->data + (a > b ? a : b);
}`,
  hints: ['Returning 0 for NULL is the trap: with negative values, a node with one child would wrongly "end" its path at the missing side.', 'Never call the helper on NULL: leaf → its value; one child → value + that child; two children → value + the larger answer.', 'if leaf return r->data;\nif (!r->left) return r->data + f(r->right);\nif (!r->right) return r->data + f(r->left);\nreturn r->data + max(f(r->left), f(r->right));'],
  tests: [btTest('sample tree', T7, 'maxPathSum()', { ret: true }), btTest('path-sum tree', TP, 'maxPathSum()', { ret: true }), btTest('negative, one-child trap', [-5, -2, -10, -1, -1, -1, -3], 'maxPathSum()', { ret: true }), btTest('single', [-7], 'maxPathSum()', { ret: true })] });

ITH({ id: 'hard-printPaths', title: 'printPaths()', target: 'printPaths',
  desc: 'Print every <b>root-to-leaf path</b> on its own line, left to right, values separated by one space (e.g. <code>42 15 27</code>). Nothing for an empty tree. The helper receives the path so far as a <code>string</code>.',
  stub: 'void BinTree::printPaths() const\n{\n    /* TODO */\n}\n\nvoid BinTree::printPaths(const TreeNode *r, string path) const\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::printPaths() const
{
    printPaths(root, "");
}

void BinTree::printPaths(const TreeNode *r, string path) const
{
    if (r == NULL) return;
    path += to_string(r->data);
    if (r->left == NULL && r->right == NULL) {
        cout << path << endl;
        return;
    }
    printPaths(r->left, path + " ");
    printPaths(r->right, path + " ");
}`,
  hints: ['The path is passed DOWN: each call gets its own copy (by value), so siblings do not see each other\'s values — no "undo" needed.', 'Append this node to the path. At a leaf print the path; otherwise recurse into both children with path + " ".', 'if (!r) return; path += to_string(r->data);\nif (leaf) { cout << path << endl; return; }\nprintPaths(r->left, path + " "); printPaths(r->right, path + " ");'],
  tests: [btTest('sample tree', T7, 'printPaths()'), btTest('path-sum tree', TP, 'printPaths()'), btTest('single', [9], 'printPaths()'), btTest('empty', [], 'printPaths()')] });

ITH({ id: 'hard-removeSubtree', title: 'removeSubtree(val)', target: 'removeSubtree',
  desc: 'Find the <b>first node in pre-order</b> that stores <code>val</code> and delete its whole subtree (no leaks); its parent\'s pointer becomes NULL. Nothing happens if val is missing. The helper returns true when it removed something, so the search can stop. You may use the given private <code>destroy(r)</code>.',
  stub: 'void BinTree::removeSubtree(int val)\n{\n    /* TODO */\n}\n\nbool BinTree::removeSubtree(TreeNode *&r, int val)\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`void BinTree::removeSubtree(int val)
{
    removeSubtree(root, val);
}

bool BinTree::removeSubtree(TreeNode *&r, int val)
{
    if (r == NULL) return false;
    if (r->data == val) {
        destroy(r);
        r = NULL;                       // the parent's pointer (through the *&)
        return true;
    }
    return removeSubtree(r->left, val) || removeSubtree(r->right, val);
}`,
  hints: ['Through TreeNode *&r, setting r = NULL changes the parent\'s left/right (or root) directly.', 'Pre-order: check this node first. Found → destroy(r); r = NULL; return true. Otherwise try the left, and only if that failed the right (|| stops early).', 'if (!r) return false;\nif (r->data == val) { destroy(r); r = NULL; return true; }\nreturn removeSubtree(r->left, val) || removeSubtree(r->right, val);'],
  tests: [btTest('inner node', T7, 'removeSubtree(9)', { after: true }), btTest('the root', TB, 'removeSubtree(50)', { after: true }), btTest('first of two equal values', [1, 7, 7, 2, -1, 3], 'removeSubtree(7)', { after: true }), btTest('missing', TB, 'removeSubtree(99)', { after: true })] });

ITH({ id: 'hard-lca', title: 'lca(a, b)', target: 'lca',
  desc: 'Return the value of the <b>lowest common ancestor</b> of the nodes storing <code>a</code> and <code>b</code> in a general binary tree (NOT a BST — you cannot use the order). A node is an ancestor of itself. Return -1 if a or b is not in the tree. Values are distinct.',
  stub: 'int BinTree::lca(int a, int b) const\n{\n    /* TODO */\n    return -1;\n}\n\nbool BinTree::containsVal(const TreeNode *r, int val) const\n{\n    /* TODO */\n    return false;\n}\n\nconst TreeNode* BinTree::lca(const TreeNode *r, int a, int b) const\n{\n    /* TODO */\n    return NULL;\n}\n',
  sol: C`int BinTree::lca(int a, int b) const
{
    if (!containsVal(root, a) || !containsVal(root, b)) return -1;
    return lca(root, a, b)->data;
}

bool BinTree::containsVal(const TreeNode *r, int val) const
{
    if (r == NULL) return false;
    return r->data == val || containsVal(r->left, val) || containsVal(r->right, val);
}

const TreeNode* BinTree::lca(const TreeNode *r, int a, int b) const
{
    if (r == NULL) return NULL;
    if (r->data == a || r->data == b) return r;
    const TreeNode *L = lca(r->left, a, b);
    const TreeNode *R = lca(r->right, a, b);
    if (L != NULL && R != NULL) return r;   // a on one side, b on the other
    return L != NULL ? L : R;
}`,
  hints: ['Let the helper return "the a/b node found in this subtree" (or NULL). Think what it means when BOTH children return something.', 'If r is a or b, return r. Otherwise ask both children: both non-NULL → r is the split point; one non-NULL → pass it up. Check that both values exist first (otherwise the answer is meaningless).', 'if (!r) return NULL; if (r->data == a || r->data == b) return r;\nL = lca(left); R = lca(right);\nif (L && R) return r; return L ? L : R;'],
  tests: [btTest('different sides', T7, 'lca(27, 3)', { ret: true }), btTest('same side', T7, 'lca(3, 86)', { ret: true }), btTest('one is the ancestor', T7, 'lca(9, 39)', { ret: true }), btTest('deep in a big tree', TZ, 'lca(11, 12)', { ret: true }), btTest('missing value', T7, 'lca(27, 100)', { ret: true })] });

ITH({ id: 'hard-isSubtree', title: 'isSubtree(other)', target: 'isSubtree',
  desc: 'Return true if <code>other</code>\'s whole tree appears in this tree as a <b>complete subtree</b>: some node here has exactly the same shape and values below it, all the way down to the leaves. An empty <code>other</code> is always a subtree. (<code>other.root</code> is accessible: same class.)',
  stub: 'bool BinTree::isSubtree(const BinTree& other) const\n{\n    /* TODO */\n    return false;\n}\n\nbool BinTree::sameTree(const TreeNode *a, const TreeNode *b) const\n{\n    /* TODO */\n    return false;\n}\n\nbool BinTree::isSubtree(const TreeNode *r, const TreeNode *s) const\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`bool BinTree::isSubtree(const BinTree& other) const
{
    return isSubtree(root, other.root);
}

bool BinTree::sameTree(const TreeNode *a, const TreeNode *b) const
{
    if (a == NULL || b == NULL) return a == b;
    return a->data == b->data && sameTree(a->left, b->left) && sameTree(a->right, b->right);
}

bool BinTree::isSubtree(const TreeNode *r, const TreeNode *s) const
{
    if (s == NULL) return true;
    if (r == NULL) return false;
    return sameTree(r, s) || isSubtree(r->left, s) || isSubtree(r->right, s);
}`,
  hints: ['Two recursions: one walks THIS tree looking for a starting node, the other compares two trees node by node.', 'sameTree: both NULL → true, one NULL → false, else data equal and both sides same. isSubtree: same here, or in the left subtree, or in the right.', 'return sameTree(r, s) || isSubtree(r->left, s) || isSubtree(r->right, s);'],
  tests: [btTest('yes', T7, 'isSubtree(u)', { ret: true, other: [9, 86, 12, -1, -1, 3, 39] }), btTest('same values, missing leaves → no', T7, 'isSubtree(u)', { ret: true, other: [9, 86, 12] }), btTest('a leaf', T7, 'isSubtree(u)', { ret: true, other: [27] }), btTest('whole tree', TB, 'isSubtree(u)', { ret: true, other: TB }), btTest('empty other', TB, 'isSubtree(u)', { ret: true, other: [] }), btTest('empty this', [], 'isSubtree(u)', { ret: true, other: [1] })] });

ITH({ id: 'hard-mergeWith', title: 'mergeWith(other)', target: 'mergeWith',
  desc: 'Overlay <code>other</code> on this tree: where <b>both</b> trees have a node, add other\'s value to this node; where only <code>other</code> has a node, create a new node here with that value (and keep copying below it). <code>other</code> must not change.',
  stub: 'void BinTree::mergeWith(const BinTree& other)\n{\n    /* TODO */\n}\n\nvoid BinTree::mergeWith(TreeNode *&r, const TreeNode *o)\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::mergeWith(const BinTree& other)
{
    mergeWith(root, other.root);
}

void BinTree::mergeWith(TreeNode *&r, const TreeNode *o)
{
    if (o == NULL) return;
    if (r == NULL) r = new TreeNode(o->data);   // children NULL: the recursion copies below
    else r->data += o->data;
    mergeWith(r->left, o->left);
    mergeWith(r->right, o->right);
}`,
  hints: ['Walk both trees in parallel: the helper gets this tree\'s pointer BY REFERENCE (it may need to create a node) and other\'s node as const.', 'o == NULL → nothing to do. r == NULL → r = new TreeNode(o->data); else add. Then recurse on (r->left, o->left) and (r->right, o->right).', 'if (!o) return;\nif (!r) r = new TreeNode(o->data); else r->data += o->data;\nmergeWith(r->left, o->left); mergeWith(r->right, o->right);'],
  tests: [
    { name: 'overlapping + extra nodes', code: `    int a[] = {1, 3, 2, 5};\n    int b[] = {2, 1, 3, -1, 4, -1, 7};\n    BinTree t(a, 4), u(b, 7);\n    t.mergeWith(u);\n    t.printSideways();\n    cout << "other unchanged: "; u.printInOrder();\n` },
    { name: 'into an empty tree', code: `    int b[] = {${TB.join(', ')}};\n    BinTree t, u(b, ${TB.length});\n    t.mergeWith(u);\n    t.printSideways();\n` },
    { name: 'empty other', code: `    int a[] = {${TB.join(', ')}};\n    BinTree t(a, ${TB.length}), u;\n    t.mergeWith(u);\n    t.printInOrder();\n` }] });

ITH({ id: 'hard-flatten', title: 'flatten()', target: 'flatten',
  desc: 'Relink the tree into a <b>right-only chain in pre-order</b>: every left pointer becomes NULL and following right pointers visits the nodes in pre-order. <b>No new, no delete, no data changes</b> — only links. The helper returns the LAST node of the chain it made.',
  checks: { noNew: true, relink: true },
  stub: 'void BinTree::flatten()\n{\n    /* TODO */\n}\n\nTreeNode* BinTree::flatten(TreeNode *r)\n{\n    /* TODO */\n    return NULL;\n}\n',
  sol: C`void BinTree::flatten()
{
    flatten(root);
}

TreeNode* BinTree::flatten(TreeNode *r)
{
    if (r == NULL) return NULL;
    TreeNode *L = r->left, *R = r->right;   // save both before relinking
    r->left = NULL;
    TreeNode *tail = r;
    if (L != NULL) {
        r->right = L;
        tail = flatten(L);
    }
    if (R != NULL) {
        tail->right = R;
        tail = flatten(R);
    }
    return tail;
}`,
  hints: ['Pre-order is node, left chain, right chain. If you know where the left chain ENDS, you can hang the right chain there — that is why the helper returns the tail.', 'Save L and R first. r->left = NULL. If L exists: r->right = L, tail = flatten(L). If R exists: tail->right = R, tail = flatten(R). Return tail.', 'TreeNode *L = r->left, *R = r->right; r->left = NULL; tail = r;\nif (L) { r->right = L; tail = flatten(L); }\nif (R) { tail->right = R; tail = flatten(R); }\nreturn tail;'],
  tests: [btTest('sample tree', T7, 'flatten()', { after: true }), btTest('full', TB, 'flatten()', { after: true }), btTest('left chain', TL, 'flatten()', { after: true }), btTest('empty', [], 'flatten()', { after: true })] });

ITH({ id: 'hard-isSymmetric', title: 'isSymmetric()', target: 'isSymmetric',
  desc: 'Return true if the tree is the <b>mirror image of itself</b> (shape and values) around the root. Empty tree: true.',
  stub: 'bool BinTree::isSymmetric() const\n{\n    /* TODO */\n    return false;\n}\n\nbool BinTree::isMirror(const TreeNode *a, const TreeNode *b) const\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`bool BinTree::isSymmetric() const
{
    if (root == NULL) return true;
    return isMirror(root->left, root->right);
}

bool BinTree::isMirror(const TreeNode *a, const TreeNode *b) const
{
    if (a == NULL || b == NULL) return a == b;
    return a->data == b->data && isMirror(a->left, b->right) && isMirror(a->right, b->left);
}`,
  hints: ['Compare the left subtree with the right subtree — but crosswise.', 'isMirror(a, b): both NULL → true; one NULL → false; else equal data AND a->left mirrors b->right AND a->right mirrors b->left.', 'return a->data == b->data && isMirror(a->left, b->right) && isMirror(a->right, b->left);'],
  tests: [btTest('symmetric', TSYM, 'isSymmetric()', { ret: true }), btTest('same values, wrong shape', TASY, 'isSymmetric()', { ret: true }), btTest('same shape, wrong values', [1, 2, 2, 3, 4, 3, 4], 'isSymmetric()', { ret: true }), btTest('single', [1], 'isSymmetric()', { ret: true }), btTest('empty', [], 'isSymmetric()', { ret: true })] });

ITH({ id: 'hard-printAncestors', title: 'printAncestors(val)', target: 'printAncestors',
  desc: 'Print the ancestors of the node storing <code>val</code>, <b>from its parent up to the root</b>, each followed by a space, then <code>endl</code>. If val is the root, print just <code>endl</code>. If val is missing, print <code>not found</code> and <code>endl</code>. The helper returns true when val is in its subtree.',
  stub: 'void BinTree::printAncestors(int val) const\n{\n    /* TODO */\n}\n\nbool BinTree::printAncestors(const TreeNode *r, int val) const\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`void BinTree::printAncestors(int val) const
{
    if (!printAncestors(root, val)) cout << "not found";
    cout << endl;
}

bool BinTree::printAncestors(const TreeNode *r, int val) const
{
    if (r == NULL) return false;
    if (r->data == val) return true;
    if (printAncestors(r->left, val) || printAncestors(r->right, val)) {
        cout << r->data << " ";        // printed on the way BACK up: parent first, root last
        return true;
    }
    return false;
}`,
  hints: ['Printing on the way DOWN gives root-first. You want parent-first: print while the recursion RETURNS.', 'Helper returns "val is in my subtree". If a child says yes, this node is an ancestor: print it, then return true.', 'if (!r) return false; if (r->data == val) return true;\nif (f(r->left) || f(r->right)) { cout << r->data << " "; return true; }\nreturn false;'],
  tests: [btTest('deep node', T7, 'printAncestors(39)'), btTest('left side', T7, 'printAncestors(27)'), btTest('the root', T7, 'printAncestors(42)'), btTest('missing', T7, 'printAncestors(5)')] });

ITH({ id: 'hard-doubleTree', title: 'doubleTree()', target: 'doubleTree',
  desc: 'For every original node, create a <b>duplicate</b> (same value) and insert it as the node\'s new <b>left</b> child; the old left subtree becomes the duplicate\'s left subtree. E.g. 2(1, 3) becomes 2(2(1(1), -), 3(3)).',
  stub: 'void BinTree::doubleTree()\n{\n    /* TODO */\n}\n\nvoid BinTree::doubleTree(TreeNode *r)\n{\n    /* TODO */\n}\n',
  sol: C`void BinTree::doubleTree()
{
    doubleTree(root);
}

void BinTree::doubleTree(TreeNode *r)
{
    if (r == NULL) return;
    doubleTree(r->left);               // first the ORIGINAL subtrees ...
    doubleTree(r->right);
    r->left = new TreeNode(r->data, r->left, NULL);   // ... then insert my duplicate
}`,
  hints: ['If you insert the duplicate first and then recurse into r->left, you recurse into the duplicate and double it again — forever.', 'Post-order: double both original subtrees first, then make r->left = new node(r->data, old left, NULL).', 'doubleTree(r->left); doubleTree(r->right);\nr->left = new TreeNode(r->data, r->left, NULL);'],
  tests: [btTest('small', [2, 1, 3], 'doubleTree()', { after: true }), btTest('sample tree', T7, 'doubleTree()', { after: true }), btTest('single', [5], 'doubleTree()', { after: true }), btTest('empty', [], 'doubleTree()', { after: true })] });

ITH({ id: 'hard-deepestLeavesSum', title: 'deepestLeavesSum()', target: 'deepestLeavesSum',
  desc: 'Return the sum of the values of the leaves on the <b>deepest level</b> (0 for an empty tree). Do it in ONE recursive pass: carry the depth down, keep the deepest depth seen and the running sum in reference parameters.',
  stub: 'int BinTree::deepestLeavesSum() const\n{\n    /* TODO */\n    return 0;\n}\n\nvoid BinTree::deepestLeavesSum(const TreeNode *r, int depth, int &maxDepth, int &sum) const\n{\n    /* TODO */\n}\n',
  sol: C`int BinTree::deepestLeavesSum() const
{
    int maxDepth = -1, sum = 0;
    deepestLeavesSum(root, 0, maxDepth, sum);
    return sum;
}

void BinTree::deepestLeavesSum(const TreeNode *r, int depth, int &maxDepth, int &sum) const
{
    if (r == NULL) return;
    if (r->left == NULL && r->right == NULL) {
        if (depth > maxDepth) {        // a new deepest level: restart the sum
            maxDepth = depth;
            sum = r->data;
        } else if (depth == maxDepth) {
            sum += r->data;
        }
        return;
    }
    deepestLeavesSum(r->left, depth + 1, maxDepth, sum);
    deepestLeavesSum(r->right, depth + 1, maxDepth, sum);
}`,
  hints: ['Depth goes DOWN as a value parameter; the deepest depth so far and the sum must be shared by all calls → int&.', 'At a leaf: deeper than maxDepth → maxDepth = depth, sum = data (restart); equal → sum += data; shallower → ignore.', 'if (leaf) { if (depth > maxDepth) { maxDepth = depth; sum = r->data; } else if (depth == maxDepth) sum += r->data; return; }\nrecurse with depth + 1.'],
  tests: [btTest('sample tree', T7, 'deepestLeavesSum()', { ret: true }), btTest('uneven', TZ, 'deepestLeavesSum()', { ret: true }), btTest('full', TB, 'deepestLeavesSum()', { ret: true }), btTest('chain', TL, 'deepestLeavesSum()', { ret: true }), btTest('empty', [], 'deepestLeavesSum()', { ret: true })] });
// ================= AVL trees =================
const AVLNODE_H = C`#ifndef AVLNODE_H
#define AVLNODE_H
#include <cstddef>

// A search tree node that also stores the height of its subtree (a leaf has height 0).
struct AVLNode
{
    int key;
    AVLNode *left;
    AVLNode *right;
    int height;

    AVLNode(int k, AVLNode *l, AVLNode *r, int h = 0)
        : key(k), left(l), right(r), height(h) {}
};

#endif`;

const AVLTREE_H = C`#ifndef AVLTREE_H
#define AVLTREE_H
#include <iostream>
#include <string>
#include <climits>
#include "AVLNode.h"
using namespace std;

class AVLTree
{
public:
    AVLTree();
    ~AVLTree();

    // ----- given -----
    void insertPlain(int x);           // BST insert WITHOUT balancing (heights are updated) - builds test shapes
    void printSideways() const;        // value(height), root on the left
    void printInOrder() const;
    int treeHeight() const;
    void rotateAt(int x, char kind);   // test hook (given where needed) on the node storing x: 'L' rotateRight,
                                       //   'R' rotateLeft, 'l' rotateLeftRight, 'r' rotateRightLeft, 'B' balance

    // ----- exercises -----
    void insert(int x);                // AVL insert (duplicates ignored)
    void remove(int x);                // AVL remove (missing: nothing happens)
    bool isAVL() const;                // strict BST + |height(left) - height(right)| <= 1 everywhere (real heights)
    int minNodes(int h) const;         // fewest nodes an AVL tree of height h can have (h = -1: 0)

private:
    AVLNode *root;
    static const int MAX_IMBALANCE = 1;

    int height(AVLNode *t) const;      // given: -1 for NULL
    void destroy(AVLNode *t);
    void printSideways(const AVLNode *t, string indent) const;
    void printInOrder(const AVLNode *t) const;
    void insertPlain(int x, AVLNode *&t);
    void rotateAt(AVLNode *&t, int x, char kind);
    AVLNode *findMin(AVLNode *t) const;

    void rotateRight(AVLNode *&k2);    // single rotation, left-left case
    void rotateLeft(AVLNode *&k1);   // single rotation, right-right case
    void rotateLeftRight(AVLNode *&k3);    // left-right case
    void rotateRightLeft(AVLNode *&k1);   // right-left case
    void balance(AVLNode *&t);
    void insert(int x, AVLNode *&t);
    void remove(int x, AVLNode *&t);
    bool isAVL(const AVLNode *t, int lo, int hi, int &h) const;   // h: real height of t
};

#endif`;

const AVL_BASE = C`#include "AVLTree.h"

// =======================//
//    IMPLEMENTED START    //
// =======================//
AVLTree::AVLTree() { root = NULL; }
AVLTree::~AVLTree() { destroy(root); }

void AVLTree::destroy(AVLNode *t)
{
    if (t == NULL) return;
    destroy(t->left);
    destroy(t->right);
    delete t;
}

int AVLTree::height(AVLNode *t) const { return t == NULL ? -1 : t->height; }

void AVLTree::insertPlain(int x) { insertPlain(x, root); }
void AVLTree::insertPlain(int x, AVLNode *&t)
{
    if (t == NULL) t = new AVLNode(x, NULL, NULL);
    else if (x < t->key) insertPlain(x, t->left);
    else if (t->key < x) insertPlain(x, t->right);
    else return;
    t->height = max(height(t->left), height(t->right)) + 1;
}

void AVLTree::printSideways() const
{
    if (root == NULL) cout << "(empty)" << endl;
    printSideways(root, "");
}
void AVLTree::printSideways(const AVLNode *t, string indent) const
{
    if (t == NULL) return;
    printSideways(t->right, indent + "      ");
    cout << indent << t->key << "(" << t->height << ")" << endl;
    printSideways(t->left, indent + "      ");
}
void AVLTree::printInOrder() const { printInOrder(root); cout << endl; }
void AVLTree::printInOrder(const AVLNode *t) const
{
    if (t == NULL) return;
    printInOrder(t->left);
    cout << t->key << " ";
    printInOrder(t->right);
}
int AVLTree::treeHeight() const { return height(root); }

AVLNode *AVLTree::findMin(AVLNode *t) const
{
    if (t == NULL) return NULL;
    while (t->left != NULL) t = t->left;
    return t;
}
`;

const AV = {
  rotL: C`void AVLTree::rotateRight(AVLNode *&k2)
{
    AVLNode *k1 = k2->left;
    k2->left = k1->right;
    k1->right = k2;
    k2->height = max(height(k2->left), height(k2->right)) + 1;
    k1->height = max(height(k1->left), k2->height) + 1;
    k2 = k1;
}`,
  rotR: C`void AVLTree::rotateLeft(AVLNode *&k1)
{
    AVLNode *k2 = k1->right;
    k1->right = k2->left;
    k2->left = k1;
    k1->height = max(height(k1->left), height(k1->right)) + 1;
    k2->height = max(height(k2->right), k1->height) + 1;
    k1 = k2;
}`,
  dbl: C`void AVLTree::rotateLeftRight(AVLNode *&k3)
{
    rotateLeft(k3->left);
    rotateRight(k3);
}

void AVLTree::rotateRightLeft(AVLNode *&k1)
{
    rotateRight(k1->right);
    rotateLeft(k1);
}`,
  balance: C`void AVLTree::balance(AVLNode *&t)
{
    if (t == NULL) return;
    if (height(t->left) - height(t->right) > MAX_IMBALANCE) {
        if (height(t->left->left) >= height(t->left->right))
            rotateRight(t);
        else
            rotateLeftRight(t);
    } else if (height(t->right) - height(t->left) > MAX_IMBALANCE) {
        if (height(t->right->right) >= height(t->right->left))
            rotateLeft(t);
        else
            rotateRightLeft(t);
    }
    t->height = max(height(t->left), height(t->right)) + 1;
}`,
  insert: C`void AVLTree::insert(int x)
{
    insert(x, root);
}

void AVLTree::insert(int x, AVLNode *&t)
{
    if (t == NULL)
        t = new AVLNode(x, NULL, NULL);
    else if (x < t->key)
        insert(x, t->left);
    else if (t->key < x)
        insert(x, t->right);
    else
        return;                         // duplicate
    balance(t);
}`,
  remove: C`void AVLTree::remove(int x)
{
    remove(x, root);
}

void AVLTree::remove(int x, AVLNode *&t)
{
    if (t == NULL) return;              // not found
    if (x < t->key)
        remove(x, t->left);
    else if (t->key < x)
        remove(x, t->right);
    else if (t->left != NULL && t->right != NULL) {   // two children
        t->key = findMin(t->right)->key;
        remove(t->key, t->right);
    } else {
        AVLNode *old = t;
        t = (t->left != NULL) ? t->left : t->right;
        delete old;
    }
    balance(t);
}`,
};
const AVL_GIVEN_NOTE = '\n// ---- also given for this question ----\n';
const KIND = { L: 'rotateRight(t)', R: 'rotateLeft(t)', l: 'rotateLeftRight(t)', r: 'rotateRightLeft(t)', B: 'balance(t)' };
// the test hook: finds the node storing x through AVLNode *& and applies the operation there
const avHook = (kinds) => C`void AVLTree::rotateAt(int x, char kind)
{
    rotateAt(root, x, kind);
}

void AVLTree::rotateAt(AVLNode *&t, int x, char kind)
{
    if (t == NULL) { cout << "no node " << x << endl; return; }
    if (x < t->key) { rotateAt(t->left, x, kind); return; }
    if (t->key < x) { rotateAt(t->right, x, kind); return; }
` + kinds.map(k => `    if (kind == '${k}') ${KIND[k]};\n`).join('') + '}';
function avFiles(stub, sol, given) {
  const g = AVL_BASE + (given && given.length ? AVL_GIVEN_NOTE + given.join('\n\n') + '\n' : '');
  return [
    { name: 'AVLTree.cpp', starter: g + '\n' + TODO_MARK + '\n\n' + stub, solution: g + '\n' + TODO_MARK + '\n\n' + sol + '\n' },
    { name: 'AVLTree.h', locked: true, src: AVLTREE_H },
    { name: 'AVLNode.h', locked: true, src: AVLNODE_H },
  ];
}
// plain: values inserted WITHOUT balancing; ins: values inserted with the student's insert; calls: statements on t
function avTest(name, o) {
  let c = '    AVLTree t;\n';
  if (o.plain) c += `    int a[] = {${o.plain.join(', ')}};\n    for (int i = 0; i < ${o.plain.length}; i++) t.insertPlain(a[i]);\n`;
  if (o.ins) c += `    int b[] = {${o.ins.join(', ')}};\n    for (int i = 0; i < ${o.ins.length}; i++) t.insert(b[i]);\n`;
  for (const s of [].concat(o.calls || [])) c += `    ${s}\n`;
  if (o.show !== false) c += '    t.printSideways();\n';
  return { name, code: c };
}
const AVQ = (o) => Q(Object.assign({ type: 'algo', style: 'lab', lab: 2, fam: 'avl', files: avFiles(o.stub, o.sol, o.given), support: 'none' }, o));

FAM('avl', 'AVL trees', 'algo', 'Rotations are 3 pointer moves + 2 height updates, done through AVLNode *& so the parent sees the new subtree root. Heights: NULL is -1, a leaf 0. printSideways shows value(height) — wrong heights are visible immediately.');

AVQ({ id: 'avl-rotL', title: 'rotateRight(k2)', target: 'rotateRight',
  desc: 'Single rotation for the <b>left-left</b> case: k2\'s left child k1 becomes the subtree root, k2 becomes k1\'s right child, and k1\'s old right subtree moves to k2\'s left. Update the heights of k2 and k1 (in the right order) and make <code>k2</code> point to the new root. Tested through <code>rotateAt(x, \'L\')</code>.',
  given: [avHook(['L'])],
  stub: 'void AVLTree::rotateRight(AVLNode *&k2)\n{\n    /* TODO */\n}\n',
  sol: AV.rotL,
  hints: ['Draw it: k2 with left child k1, and k1 has a right subtree B. After the rotation k1 is on top, k2 is k1\'s right child, and B hangs under k2 as its LEFT.', 'Three links: k2->left = k1->right; k1->right = k2; then k2 = k1 (the *& updates the parent). Heights: k2 FIRST (it is now lower), then k1.', 'AVLNode *k1 = k2->left; k2->left = k1->right; k1->right = k2;\nk2->height = max(height(k2->left), height(k2->right)) + 1;\nk1->height = max(height(k1->left), k2->height) + 1;\nk2 = k1;'],
  tests: [avTest('3-chain at the root', { plain: [30, 20, 10], calls: "t.rotateAt(30, 'L');" }), avTest('the middle subtree moves', { plain: [50, 30, 60, 20, 40, 10], calls: "t.rotateAt(50, 'L');" }), avTest('inside the tree (parent link)', { plain: [100, 50, 150, 30, 20], calls: "t.rotateAt(30, 'L');" })] });

AVQ({ id: 'avl-rotR', title: 'rotateLeft(k1)', target: 'rotateLeft',
  desc: 'The mirror image: single rotation for the <b>right-right</b> case. k1\'s right child k2 becomes the subtree root, k1 becomes k2\'s left child, k2\'s old left subtree moves to k1\'s right. Update heights and <code>k1</code>. Tested through <code>rotateAt(x, \'R\')</code>.',
  given: [avHook(['R'])],
  stub: 'void AVLTree::rotateLeft(AVLNode *&k1)\n{\n    /* TODO */\n}\n',
  sol: AV.rotR,
  hints: ['Exactly rotateRight with left and right swapped everywhere.', 'k1->right = k2->left; k2->left = k1; heights: k1 first, then k2; k1 = k2.', 'AVLNode *k2 = k1->right; k1->right = k2->left; k2->left = k1;\nk1->height = max(height(k1->left), height(k1->right)) + 1;\nk2->height = max(height(k2->right), k1->height) + 1;\nk1 = k2;'],
  tests: [avTest('3-chain at the root', { plain: [10, 20, 30], calls: "t.rotateAt(10, 'R');" }), avTest('the middle subtree moves', { plain: [20, 10, 40, 30, 50, 60], calls: "t.rotateAt(20, 'R');" }), avTest('inside the tree (parent link)', { plain: [100, 50, 150, 170, 180], calls: "t.rotateAt(150, 'R');" })] });

AVQ({ id: 'avl-double', title: 'rotateLeftRight / rotateRightLeft', target: ['rotateLeftRight', 'rotateRightLeft'],
  desc: 'Double rotations, written with the two given single rotations. <b>Left-right</b> case (<code>rotateLeftRight(k3)</code>): first rotate k3\'s left child with ITS right child, then rotate k3 with its left child. <b>Right-left</b> is the mirror. Tested with <code>rotateAt(x, \'l\')</code> and <code>rotateAt(x, \'r\')</code>.',
  given: [AV.rotL, AV.rotR, avHook(['l', 'r'])],
  stub: 'void AVLTree::rotateLeftRight(AVLNode *&k3)\n{\n    /* TODO */\n}\n\nvoid AVLTree::rotateRightLeft(AVLNode *&k1)\n{\n    /* TODO */\n}\n',
  sol: AV.dbl,
  hints: ['A double rotation = two single rotations. The first one turns the zig-zag into a straight line, the second one fixes the straight line.', 'Left-right: the bend is at k3->left, so first rotateLeft(k3->left), then rotateRight(k3). Pass the pointers themselves (they are *& parameters).', 'rotateLeft(k3->left); rotateRight(k3);\n\nrotateRight(k1->right); rotateLeft(k1);'],
  tests: [avTest('left-right at the root', { plain: [30, 10, 20], calls: "t.rotateAt(30, 'l');" }), avTest('right-left at the root', { plain: [10, 30, 20], calls: "t.rotateAt(10, 'r');" }), avTest('left-right with subtrees', { plain: [50, 20, 60, 10, 40, 30, 45], calls: "t.rotateAt(50, 'l');" }), avTest('right-left inside', { plain: [40, 20, 60, 80, 70], calls: "t.rotateAt(60, 'r');" })] });

AVQ({ id: 'avl-balance', title: 'balance(t)', target: 'balance',
  desc: 'Write <code>balance</code>: if the left side is more than <code>MAX_IMBALANCE</code> (1) taller, use a single rotation when the left child\'s LEFT subtree is at least as tall as its right one, else a double rotation; mirror for the right side. Always finish by recomputing <code>t</code>\'s height. NULL: do nothing. All four rotations are given. Tested with <code>rotateAt(x, \'B\')</code>.',
  given: [AV.rotL, AV.rotR, AV.dbl, avHook(['B'])],
  stub: 'void AVLTree::balance(AVLNode *&t)\n{\n    /* TODO */\n}\n',
  sol: AV.balance,
  hints: ['Compare height(t->left) and height(t->right); a difference of 2 needs a rotation. Which one depends on the grandchild that is taller.', 'Left too tall: height(t->left->left) >= height(t->left->right) → rotateRight(t), else rotateLeftRight(t). The >= matters after a removal (both grandchildren equal → single).', 'if (h(L) - h(R) > 1) { if (h(L->left) >= h(L->right)) rotateRight(t); else rotateLeftRight(t); }\nelse if (h(R) - h(L) > 1) { mirror }\nt->height = max(h(t->left), h(t->right)) + 1;'],
  tests: [avTest('left-left', { plain: [30, 20, 10], calls: "t.rotateAt(30, 'B');" }), avTest('left-right', { plain: [30, 10, 20], calls: "t.rotateAt(30, 'B');" }), avTest('right-right', { plain: [10, 20, 30], calls: "t.rotateAt(10, 'B');" }), avTest('right-left', { plain: [10, 30, 20], calls: "t.rotateAt(10, 'B');" }), avTest('already balanced: only the height', { plain: [20, 10, 30], calls: "t.rotateAt(20, 'B');" }), avTest('equal grandchildren → single', { plain: [50, 30, 60, 20, 40, 10, 35], calls: "t.rotateAt(50, 'B');" })] });

AVQ({ id: 'avl-insert', title: 'insert(x)', target: 'insert', stepLimit: 300000,
  desc: 'AVL insertion: the usual recursive BST insert with <code>AVLNode *&amp;t</code> (duplicates ignored), then call the given <code>balance(t)</code> on the way back up — it also fixes the height.',
  given: [AV.rotL, AV.rotR, AV.dbl, AV.balance],
  stub: 'void AVLTree::insert(int x)\n{\n    /* TODO */\n}\n\nvoid AVLTree::insert(int x, AVLNode *&t)\n{\n    /* TODO */\n}\n',
  sol: AV.insert,
  hints: ['It is the BST addR you already know, plus one line at the end.', 'NULL → new AVLNode(x, NULL, NULL). Smaller → left, larger → right, equal → return (no balance needed). After the recursive call: balance(t).', 'if (!t) t = new AVLNode(x, NULL, NULL);\nelse if (x < t->key) insert(x, t->left);\nelse if (t->key < x) insert(x, t->right);\nelse return;\nbalance(t);'],
  tests: [avTest('ascending 1..7 → perfect tree', { ins: [1, 2, 3, 4, 5, 6, 7] }), avTest('mixed: 3 2 1 4 5 6 7 16 15 14', { ins: [3, 2, 1, 4, 5, 6, 7, 16, 15, 14] }), avTest('zig-zag inserts', { ins: [50, 20, 40, 10, 15, 60, 55] }), avTest('duplicates', { ins: [5, 3, 5, 3, 8], calls: 't.printInOrder();' }), avTest('100 ascending: height', { show: false, calls: ['for (int i = 1; i <= 100; i++) t.insert(i);', 'cout << "height " << t.treeHeight() << endl;'] })] });

AVQ({ id: 'avl-remove', title: 'remove(x)', target: 'remove',
  desc: 'AVL removal: BST remove with <code>AVLNode *&amp;t</code> — two children: copy the minimum of the right subtree into t and remove that value from the right subtree; otherwise replace t by its only child (or NULL) and delete the old node. Finish every call with the given <code>balance(t)</code>. Missing value: nothing happens.',
  given: [AV.rotL, AV.rotR, AV.dbl, AV.balance, AV.insert],
  stub: 'void AVLTree::remove(int x)\n{\n    /* TODO */\n}\n\nvoid AVLTree::remove(int x, AVLNode *&t)\n{\n    /* TODO */\n}\n',
  sol: AV.remove,
  hints: ['Same as the BST remove; the only new thing is balance(t) at the end of EVERY call (balance handles t == NULL).', 'Two children: t->key = findMin(t->right)->key; remove(t->key, t->right). One/zero children: old = t; t = child-or-NULL; delete old.', 'if (!t) return;\nif (x < t->key) remove(x, t->left); else if (t->key < x) remove(x, t->right);\nelse if (t->left && t->right) { t->key = findMin(t->right)->key; remove(t->key, t->right); }\nelse { AVLNode *old = t; t = t->left ? t->left : t->right; delete old; }\nbalance(t);'],
  tests: [avTest('leaf → rotation at the root', { ins: [20, 10, 30, 40], calls: 't.remove(10);' }), avTest('two children', { ins: [50, 30, 70, 20, 40, 60, 80, 35], calls: 't.remove(30);' }), avTest('the root', { ins: [1, 2, 3, 4, 5, 6, 7], calls: 't.remove(4);' }), avTest('double rotation after removal', { ins: [40, 20, 60, 10, 30, 50, 25], calls: 't.remove(50);' }), avTest('missing + until empty', { ins: [2, 1, 3], calls: ['t.remove(9);', 't.remove(2);', 't.remove(1);', 't.remove(3);'] })] });

AVQ({ id: 'avl-isAVL', title: 'isAVL()', target: 'isAVL',
  desc: 'Return true if the tree is a valid AVL tree: a <b>strict BST</b> and at every node the <b>real</b> heights of the two subtrees differ by at most 1. Do not trust the stored <code>height</code> fields. One pass: the helper checks the range (lo, hi) and returns the real height through <code>int &amp;h</code>. Empty tree: true.',
  stub: 'bool AVLTree::isAVL() const\n{\n    /* TODO */\n    return false;\n}\n\nbool AVLTree::isAVL(const AVLNode *t, int lo, int hi, int &h) const\n{\n    /* TODO */\n    return false;\n}\n',
  sol: C`bool AVLTree::isAVL() const
{
    int h;
    return isAVL(root, INT_MIN, INT_MAX, h);
}

bool AVLTree::isAVL(const AVLNode *t, int lo, int hi, int &h) const
{
    if (t == NULL) { h = -1; return true; }
    if (t->key <= lo || t->key >= hi) return false;
    int hl, hr;
    if (!isAVL(t->left, lo, t->key, hl)) return false;
    if (!isAVL(t->right, t->key, hi, hr)) return false;
    if (hl - hr > 1 || hr - hl > 1) return false;
    h = 1 + (hl > hr ? hl : hr);
    return true;
}`,
  hints: ['Two answers come up from each subtree: "is it valid" (return value) and "how tall is it" (the int& h).', 'NULL: h = -1, true. Otherwise check lo < key < hi, recurse left with (lo, key) and right with (key, hi), then compare hl and hr, then set h.', 'if (!t) { h = -1; return true; }\nif (t->key <= lo || t->key >= hi) return false;\nif (!isAVL(t->left, lo, t->key, hl) || !isAVL(t->right, t->key, hi, hr)) return false;\nif (abs(hl - hr) > 1) return false; h = 1 + max(hl, hr); return true;'],
  tests: [avTest('built by plain inserts, balanced', { plain: [50, 30, 70, 20, 40, 60], show: false, calls: 'cout << boolalpha << t.isAVL() << endl;' }), avTest('unbalanced deep down', { plain: [50, 30, 70, 20, 10], show: false, calls: 'cout << boolalpha << t.isAVL() << endl;' }), avTest('balanced at the root only', { plain: [50, 30, 70, 20, 60, 80, 10, 5], show: false, calls: 'cout << boolalpha << t.isAVL() << endl;' }), avTest('empty and single', { show: false, calls: ['cout << boolalpha << t.isAVL() << " ";', 't.insertPlain(1);', 'cout << t.isAVL() << endl;'] })] });

AVQ({ id: 'avl-minNodes', title: 'minNodes(h)', target: 'minNodes',
  desc: 'Return the <b>smallest number of nodes</b> an AVL tree of height <code>h</code> can have (h = -1: 0 nodes, h = 0: 1 node). Recursive: the sparsest AVL tree of height h is a root, one sparsest subtree of height h-1 and one of height h-2. (This is the formula behind the O(log n) height bound.)',
  stub: 'int AVLTree::minNodes(int h) const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int AVLTree::minNodes(int h) const
{
    if (h < 0) return 0;
    if (h == 0) return 1;
    return 1 + minNodes(h - 1) + minNodes(h - 2);
}`,
  hints: ['Draw the sparsest AVL trees of height 0, 1, 2: they have 1, 2, 4 nodes.', 'N(h) = 1 + N(h-1) + N(h-2), with N(-1) = 0 and N(0) = 1.', 'if (h < 0) return 0; if (h == 0) return 1; return 1 + minNodes(h - 1) + minNodes(h - 2);'],
  tests: [{ name: 'h = -1 .. 10', code: '    AVLTree t;\n    for (int h = -1; h <= 10; h++) cout << t.minNodes(h) << " ";\n    cout << endl;\n' }] });
// ================= augmented search trees (RankTree, OrderedSet) =================
// height/size metadata, complete-BST rebuild by relinking, moving the successor node, a comparator functor.
const RNODE_H = C`#ifndef RNODE_H
#define RNODE_H
#include <cstddef>

struct RNode
{
    int key;
    RNode *left;
    RNode *right;
    int height;     // leaf: 0
    int size;       // nodes in this subtree, itself included

    RNode(int k) : key(k), left(NULL), right(NULL), height(0), size(1) {}
};

#endif`;
const RANK_H = C`#ifndef RANKTREE_H
#define RANKTREE_H
#include <iostream>
#include <string>
#include <vector>
#include "RNode.h"
using namespace std;

// A BST of distinct ints where every node also knows its height and its subtree size.
class RankTree
{
public:
    RankTree();
    ~RankTree();
    void insertPlain(int k);                // given: BST insert that keeps height/size correct
    void printSideways() const;             // given: key[height,size]
    void printInOrder() const;              // given
    const RNode *findNode(int k) const;     // given: the node storing k, or NULL (tests compare addresses)
    bool checkMeta() const;                 // given: are all stored heights/sizes correct?

    // ----- exercises -----
    void insert(int k);                     // BST insert; fix height and size on the way back up
    int rank(int k) const;                  // how many keys are < k   (O(height), use size)
    int select(int i) const;                // the i-th smallest key, i = 0 .. size-1   (O(height))
    void rebuildComplete();                 // relink the SAME nodes into a complete BST (no new / delete)
    void remove(int k);                     // two children: MOVE the successor node into the hole

private:
    RNode *root;
    static int h(const RNode *n) { return n == NULL ? -1 : n->height; }
    static int sz(const RNode *n) { return n == NULL ? 0 : n->size; }
    static void update(RNode *n);           // given: recompute n's height and size from its children
    void destroy(RNode *n);
    void insertPlain(int k, RNode *&t);
    void printSideways(const RNode *n, string indent) const;
    void printInOrder(const RNode *n) const;
    bool checkMeta(const RNode *n) const;

    void insert(int k, RNode *&t);
    void collect(RNode *n, vector<RNode *> &out);
    RNode *build(vector<RNode *> &v, int lo, int hi);    // returns the root of a complete BST of v[lo..hi]
    static int leftCount(int n);                         // nodes in the LEFT subtree of a complete tree of n nodes
    RNode *detachMin(RNode *&t);                         // unlink the minimum node of t and return it
    void remove(int k, RNode *&t);
};

#endif`;
const RANK_BASE = C`#include "RankTree.h"

// =======================//
//    IMPLEMENTED START    //
// =======================//
RankTree::RankTree() { root = NULL; }
RankTree::~RankTree() { destroy(root); }
void RankTree::destroy(RNode *n)
{
    if (n == NULL) return;
    destroy(n->left);
    destroy(n->right);
    delete n;
}
void RankTree::update(RNode *n)
{
    n->height = 1 + max(h(n->left), h(n->right));
    n->size = 1 + sz(n->left) + sz(n->right);
}
void RankTree::insertPlain(int k) { insertPlain(k, root); }
void RankTree::insertPlain(int k, RNode *&t)
{
    if (t == NULL) { t = new RNode(k); return; }
    if (k < t->key) insertPlain(k, t->left);
    else if (t->key < k) insertPlain(k, t->right);
    else return;
    update(t);
}
void RankTree::printSideways() const
{
    if (root == NULL) cout << "(empty)" << endl;
    printSideways(root, "");
}
void RankTree::printSideways(const RNode *n, string indent) const
{
    if (n == NULL) return;
    printSideways(n->right, indent + "        ");
    cout << indent << n->key << "[" << n->height << "," << n->size << "]" << endl;
    printSideways(n->left, indent + "        ");
}
void RankTree::printInOrder() const { printInOrder(root); cout << endl; }
void RankTree::printInOrder(const RNode *n) const
{
    if (n == NULL) return;
    printInOrder(n->left);
    cout << n->key << " ";
    printInOrder(n->right);
}
const RNode *RankTree::findNode(int k) const
{
    const RNode *p = root;
    while (p != NULL && p->key != k) p = k < p->key ? p->left : p->right;
    return p;
}
bool RankTree::checkMeta() const { return checkMeta(root); }
bool RankTree::checkMeta(const RNode *n) const
{
    if (n == NULL) return true;
    if (!checkMeta(n->left) || !checkMeta(n->right)) return false;
    return n->height == 1 + max(h(n->left), h(n->right)) && n->size == 1 + sz(n->left) + sz(n->right);
}
`;
function rkFiles(stub, sol) {
  return [
    { name: 'RankTree.cpp', starter: RANK_BASE + '\n' + TODO_MARK + '\n\n' + stub, solution: RANK_BASE + '\n' + TODO_MARK + '\n\n' + sol + '\n' },
    { name: 'RankTree.h', locked: true, src: RANK_H },
    { name: 'RNode.h', locked: true, src: RNODE_H },
  ];
}
const rkTest = (name, keys, lines, o = {}) => ({ name, code: '    RankTree t;\n' + (keys.length ? `    int a[] = {${keys.join(', ')}};\n    for (int i = 0; i < ${keys.length}; i++) t.${o.ins ? 'insert' : 'insertPlain'}(a[i]);\n` : '') + [].concat(lines).map(l => '    ' + l + '\n').join('') });
const RKQ = (o) => Q(Object.assign({ type: 'algo', style: 'lab', lab: 2, fam: 'aug-tree', files: rkFiles(o.stub, o.sol), support: 'none' }, o));
const RK7 = [50, 30, 70, 20, 40, 60, 80];
const RKU = [40, 20, 60, 10, 30, 50, 70, 5, 15, 25, 35, 45];

FAM('aug-tree', 'Augmented search trees (RankTree, OrderedSet)', 'algo', 'Search trees that store extra data: subtree height/size kept correct on every change, rank/select in O(height) with the sizes, rebuilding a complete BST by relinking the same nodes, moving the successor NODE in remove, and a comparator functor.');

RKQ({ id: 'rank-insert', title: 'insert(k) with height + size', target: 'insert',
  desc: 'BST insert of a new key (duplicates: nothing changes). Every node on the path gets a new descendant, so after the recursive call <b>fix that node\'s height and size</b> — the given static <code>update(n)</code> does exactly that. <code>printSideways</code> shows <code>key[height,size]</code>.',
  stub: 'void RankTree::insert(int k)\n{\n    /* TODO */\n}\n\nvoid RankTree::insert(int k, RNode *&t)\n{\n    /* TODO */\n}\n',
  sol: C`void RankTree::insert(int k)
{
    insert(k, root);
}

void RankTree::insert(int k, RNode *&t)
{
    if (t == NULL) {
        t = new RNode(k);              // a leaf already has height 0, size 1
        return;
    }
    if (k < t->key) insert(k, t->left);
    else if (t->key < k) insert(k, t->right);
    else return;                       // duplicate: nothing changed, nothing to fix
    update(t);                         // on the way BACK UP: the child is already correct
}`,
  hints: ['Only the nodes on the insertion path change; fix them while the recursion returns (children first, then the parent).', 'Normal *& insert; after the recursive call, update(t). For a duplicate, return before updating (nothing changed).', 'if (!t) { t = new RNode(k); return; }\nif (k < t->key) insert(k, t->left); else if (t->key < k) insert(k, t->right); else return;\nupdate(t);'],
  tests: [rkTest('7 keys', RK7, ['t.printSideways();', 'cout << boolalpha << t.checkMeta() << endl;'], { ins: true }), rkTest('chain', [1, 2, 3, 4], ['t.printSideways();'], { ins: true }), rkTest('duplicates', [5, 3, 5, 8, 3], ['t.printSideways();', 'cout << boolalpha << t.checkMeta() << endl;'], { ins: true })] });

RKQ({ id: 'rank-rank', title: 'rank(k)', target: 'rank',
  desc: 'Return how many keys are <b>smaller than k</b> (k does not have to be in the tree). Walk ONE path from the root: when you go right, everything in the left subtree and the node itself are smaller. O(height), no traversal of the whole tree.',
  stub: 'int RankTree::rank(int k) const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int RankTree::rank(int k) const
{
    int r = 0;
    const RNode *p = root;
    while (p != NULL) {
        if (k <= p->key) {
            p = p->left;               // nothing here is counted
        } else {
            r += sz(p->left) + 1;      // the left subtree and p are all < k
            p = p->right;
        }
    }
    return r;
}`,
  hints: ['At node p: if k <= p->key, everything on the right and p itself is >= k → go left, count nothing.', 'If k > p->key: p and its whole left subtree are < k → add sz(p->left) + 1 and go right.', 'while (p) { if (k <= p->key) p = p->left; else { r += sz(p->left) + 1; p = p->right; } }'],
  tests: [rkTest('every key and gaps', RKU, ['int q[] = {0, 5, 12, 25, 40, 41, 70, 99};', 'for (int i = 0; i < 8; i++) cout << t.rank(q[i]) << " ";', 'cout << endl;']), rkTest('empty', [], ['cout << t.rank(3) << endl;'])] });

RKQ({ id: 'rank-select', title: 'select(i)', target: 'select',
  desc: 'Return the <b>i-th smallest</b> key (i = 0 is the minimum, i = size-1 the maximum). Use the subtree sizes to decide at every node whether the answer is on the left, here, or on the right (then i shrinks). O(height). The tests only ask valid i.',
  stub: 'int RankTree::select(int i) const\n{\n    /* TODO */\n    return 0;\n}\n',
  sol: C`int RankTree::select(int i) const
{
    const RNode *p = root;
    while (p != NULL) {
        int L = sz(p->left);
        if (i < L) {
            p = p->left;
        } else if (i == L) {
            return p->key;             // exactly L keys are smaller
        } else {
            i -= L + 1;                // skip the left subtree and p
            p = p->right;
        }
    }
    return -1;
}`,
  hints: ['At p there are L = sz(p->left) keys smaller than p->key, so p itself is number L (0-based).', 'i < L → left; i == L → p; i > L → right, but the index there is i - L - 1.', 'int L = sz(p->left); if (i < L) p = p->left; else if (i == L) return p->key; else { i -= L + 1; p = p->right; }'],
  tests: [rkTest('all positions', RKU, ['for (int i = 0; i < 12; i++) cout << t.select(i) << " ";', 'cout << endl;']), rkTest('chain', [1, 2, 3, 4, 5], ['cout << t.select(0) << " " << t.select(4) << " " << t.select(2) << endl;'])] });

RKQ({ id: 'rank-rebuild', title: 'rebuildComplete() — relink, no new', target: ['rebuildComplete', 'collect', 'build', 'leftCount'],
  checks: { noNew: true },
  desc: 'Turn the tree into a <b>complete BST using the same nodes</b>: collect the node pointers in-order into a <code>vector&lt;RNode*&gt;</code>, then rebuild recursively. For n nodes the root is <code>v[lo + leftCount(n)]</code>, where <code>leftCount(n)</code> is the number of nodes in the left subtree of a complete tree of n nodes. Fix every height/size. <b>No new, no delete</b> (tests compare node addresses).',
  stub: 'void RankTree::rebuildComplete()\n{\n    /* TODO */\n}\n\nvoid RankTree::collect(RNode *n, vector<RNode *> &out)\n{\n    /* TODO */\n}\n\nint RankTree::leftCount(int n)\n{\n    /* TODO */\n    return 0;\n}\n\nRNode *RankTree::build(vector<RNode *> &v, int lo, int hi)\n{\n    /* TODO */\n    return NULL;\n}\n',
  sol: C`void RankTree::rebuildComplete()
{
    vector<RNode *> v;
    collect(root, v);
    root = build(v, 0, (int)v.size() - 1);
}

void RankTree::collect(RNode *n, vector<RNode *> &out)
{
    if (n == NULL) return;
    collect(n->left, out);
    out.push_back(n);
    collect(n->right, out);
}

int RankTree::leftCount(int n)
{
    int levels = 0;                    // height of a complete tree of n nodes = floor(log2 n)
    while ((2 << levels) <= n) levels++;
    if (levels == 0) return 0;
    int full = (1 << levels) - 1;      // nodes above the last level
    int last = n - full;               // nodes on the last level
    int half = 1 << (levels - 1);      // last-level slots under the left child
    return (half - 1) + (last < half ? last : half);
}

RNode *RankTree::build(vector<RNode *> &v, int lo, int hi)
{
    int n = hi - lo + 1;
    if (n <= 0) return NULL;
    int mid = lo + leftCount(n);
    RNode *r = v[mid];
    r->left = build(v, lo, mid - 1);
    r->right = build(v, mid + 1, hi);
    update(r);                         // children are finished: fix height and size
    return r;
}`,
  hints: ['In-order gives the nodes sorted. The root of a complete tree is NOT always the middle: the last level fills from the LEFT, so the left subtree can be bigger.', 'leftCount(n): h = floor(log2 n); full levels above the last hold 2^h - 1 nodes; last = n - (2^h - 1); the left child can take at most 2^(h-1) of the last level. left = (2^(h-1) - 1) + min(last, 2^(h-1)).', 'build: n = hi - lo + 1; if (n <= 0) return NULL; mid = lo + leftCount(n); r = v[mid]; r->left = build(lo, mid-1); r->right = build(mid+1, hi); update(r); return r;'],
  tests: [
    rkTest('chain of 5 → complete, same nodes', [1, 2, 3, 4, 5], ['const RNode *before[5];', 'for (int i = 0; i < 5; i++) before[i] = t.findNode(i + 1);', 't.rebuildComplete();', 't.printSideways();', 'bool same = true;', 'for (int i = 0; i < 5; i++) if (t.findNode(i + 1) != before[i]) same = false;', 'cout << (same ? "same nodes" : "nodes were replaced") << endl;']),
    { name: 'sizes 1 .. 12', code: '    for (int n = 1; n <= 12; n++) {\n        RankTree t;\n        for (int k = n; k >= 1; k--) t.insertPlain(k);\n        t.rebuildComplete();\n        cout << "n=" << n << ": "; t.printInOrder();\n        t.printSideways();\n    }\n' },
    rkTest('bushy tree of 10, metadata', [50, 20, 80, 10, 30, 90, 25, 27, 26, 85], ['t.rebuildComplete();', 't.printSideways();', 'cout << boolalpha << t.checkMeta() << endl;']),
    rkTest('empty', [], ['t.rebuildComplete();', 't.printSideways();'])] });

RKQ({ id: 'rank-removeMove', title: 'remove(k) — move the successor node', target: ['remove', 'detachMin'],
  desc: 'Remove key k (missing: nothing). Zero or one child: splice the node out. <b>Two children: do NOT copy keys</b> — unlink the minimum node of the right subtree with <code>detachMin</code> (it returns that node and fixes the metadata on its path), put that very node in the removed node\'s place with its children, and delete the removed node. Fix height/size on every path you changed.',
  stub: 'RNode *RankTree::detachMin(RNode *&t)\n{\n    /* TODO */\n    return NULL;\n}\n\nvoid RankTree::remove(int k)\n{\n    /* TODO */\n}\n\nvoid RankTree::remove(int k, RNode *&t)\n{\n    /* TODO */\n}\n',
  sol: C`RNode *RankTree::detachMin(RNode *&t)
{
    if (t->left == NULL) {
        RNode *m = t;
        t = t->right;                  // the parent now points past the minimum
        return m;
    }
    RNode *m = detachMin(t->left);
    update(t);                         // this subtree lost a node
    return m;
}

void RankTree::remove(int k)
{
    remove(k, root);
}

void RankTree::remove(int k, RNode *&t)
{
    if (t == NULL) return;
    if (k < t->key) remove(k, t->left);
    else if (t->key < k) remove(k, t->right);
    else {
        RNode *old = t;
        if (t->left != NULL && t->right != NULL) {
            RNode *s = detachMin(t->right);   // old->right is already fixed by detachMin
            s->left = old->left;
            s->right = old->right;
            t = s;                            // the successor NODE takes the place
        } else {
            t = (t->left != NULL) ? t->left : t->right;
        }
        delete old;
        if (t != NULL) update(t);
        return;
    }
    update(t);
}`,
  hints: ['detachMin(t): if t has no left child, t is the minimum — replace it (through the *&) by its right child and return it. Otherwise recurse left and update(t) afterwards.', 'Two children: s = detachMin(t->right); s->left = old->left; s->right = old->right; t = s; delete old; update(t). Every ancestor of the removed position also needs update(t) on the way back.', 'else { RNode *old = t;\n  if (both) { RNode *s = detachMin(t->right); s->left = old->left; s->right = old->right; t = s; }\n  else t = t->left ? t->left : t->right;\n  delete old; if (t) update(t); return; }\nupdate(t);'],
  tests: [
    rkTest('two children: the successor node moves', RK7, ['const RNode *succ = t.findNode(60);', 't.remove(50);', 't.printSideways();', 'cout << (t.findNode(60) == succ ? "same successor node" : "successor was copied") << endl;', 'cout << boolalpha << t.checkMeta() << endl;']),
    rkTest('successor is the right child', [50, 30, 70, 80], ['t.remove(50);', 't.printSideways();']),
    rkTest('leaf and one child', RKU, ['t.remove(5);', 't.remove(10);', 't.printSideways();', 'cout << boolalpha << t.checkMeta() << endl;']),
    rkTest('missing, then everything', [2, 1, 3], ['t.remove(9);', 't.remove(2);', 't.printSideways();', 't.remove(1);', 't.remove(3);', 't.printSideways();'])] });

// ---- comparator functor
const OSET_H = C`#ifndef ORDERED_SET_H
#define ORDERED_SET_H
#include <iostream>
#include <functional>
using namespace std;

struct SNode
{
    int value;
    SNode *left;
    SNode *right;
    SNode(int v) : value(v), left(NULL), right(NULL) {}
};

// Comparators used by the tests (given)
struct ByAbs { bool operator()(int a, int b) const { return (a < 0 ? -a : a) < (b < 0 ? -b : b); } };
struct ByLastDigit { bool operator()(int a, int b) const { return a % 10 < b % 10; } };

// A BST set ordered ONLY through the comparator: a goes left of b when cmp(a, b) is true.
// a and b are "equal" (the same element) when neither cmp(a, b) nor cmp(b, a).
template <class Comparator = std::less<int> >
class OrderedSet
{
public:
    OrderedSet() : root(NULL) {}
    ~OrderedSet() { destroy(root); }
    bool insert(int x);              // false if an equal element is already there
    bool contains(int x) const;
    void print() const { print(root); cout << endl; }   // given: in-order

private:
    SNode *root;
    Comparator cmp;
    void destroy(SNode *n) { if (n) { destroy(n->left); destroy(n->right); delete n; } }
    void print(const SNode *n) const { if (n) { print(n->left); cout << n->value << " "; print(n->right); } }
};

#include "OrderedSet_impl.h"
#endif`;
Q({ id: 'oset-functor', type: 'algo', style: 'lab', lab: 2, fam: 'aug-tree', title: 'OrderedSet<Comparator>: insert / contains', target: ['insert', 'contains'],
  desc: 'Implement <code>insert</code> and <code>contains</code> of a BST set that compares <b>only through the functor</b> <code>cmp</code> — never with &lt; or ==. Equal means <code>!cmp(a, b) &amp;&amp; !cmp(b, a)</code>. With <code>ByAbs</code>, -3 and 3 are the same element; with <code>std::greater&lt;int&gt;</code> the in-order print is descending.',
  support: 'none',
  files: [
    { name: 'OrderedSet_impl.h', starter: 'template <class Comparator>\nbool OrderedSet<Comparator>::insert(int x)\n{\n    /* TODO */\n    return false;\n}\n\ntemplate <class Comparator>\nbool OrderedSet<Comparator>::contains(int x) const\n{\n    /* TODO */\n    return false;\n}\n',
      solution: C`template <class Comparator>
bool OrderedSet<Comparator>::insert(int x)
{
    SNode **p = &root;
    while (*p != NULL) {
        if (cmp(x, (*p)->value)) p = &(*p)->left;
        else if (cmp((*p)->value, x)) p = &(*p)->right;
        else return false;             // neither is "less": equal
    }
    *p = new SNode(x);
    return true;
}

template <class Comparator>
bool OrderedSet<Comparator>::contains(int x) const
{
    const SNode *p = root;
    while (p != NULL) {
        if (cmp(x, p->value)) p = p->left;
        else if (cmp(p->value, x)) p = p->right;
        else return true;
    }
    return false;
}
` },
    { name: 'OrderedSet.h', locked: true, src: OSET_H }],
  hints: ['Replace every "x < y" by cmp(x, y). There is no ==: if cmp(x, v) is false and cmp(v, x) is false, x and v are equal.', 'Walk down: cmp(x, v) → left; cmp(v, x) → right; otherwise equal (insert: return false, contains: true). Insert must change a parent pointer, and the header has no helper for recursion: loop with a pointer-to-pointer (SNode **p = &root) or remember the parent.', 'if (cmp(x, n->value)) go left; else if (cmp(n->value, x)) go right; else equal;'],
  tests: [
    { name: 'std::less (default)', code: '    OrderedSet<> s;\n    int a[] = {5, 2, 8, 2, 9, 1};\n    for (int i = 0; i < 6; i++) cout << s.insert(a[i]);\n    cout << endl;\n    s.print();\n    cout << s.contains(8) << s.contains(7) << endl;\n' },
    { name: 'std::greater: descending', code: '    OrderedSet<greater<int> > s;\n    int a[] = {5, 2, 8, 1, 9};\n    for (int i = 0; i < 5; i++) s.insert(a[i]);\n    s.print();\n' },
    { name: 'ByAbs: -3 equals 3', code: '    OrderedSet<ByAbs> s;\n    int a[] = {3, -3, -7, 1, 7, -1, 0};\n    for (int i = 0; i < 7; i++) cout << s.insert(a[i]);\n    cout << endl;\n    s.print();\n    cout << s.contains(-7) << s.contains(5) << endl;\n' },
    { name: 'ByLastDigit: 13 equals 3', code: '    OrderedSet<ByLastDigit> s;\n    int a[] = {13, 24, 3, 7, 117, 50};\n    for (int i = 0; i < 6; i++) cout << s.insert(a[i]);\n    cout << endl;\n    s.print();\n    cout << s.contains(33) << s.contains(5) << endl;\n' }] });
// generated by tools/mkbugs.js
const BUG_PATCHES = [{"base":"dll-insertSorted","file":"DList.cpp","kind":"order","at":57,"del":2,"ins":["    p->prev = n;","    p->prev->next = n;"],"acc":[58,59],"fix":["    p->prev->next = n;","    p->prev = n;"]},{"base":"dll-removeFirst","file":"DList.cpp","kind":"leak","at":59,"del":1,"ins":[],"acc":[59,60],"fix":["    delete p;"],"missing":1},{"base":"dll-removeBetween","file":"DList.cpp","kind":"leak","at":62,"del":1,"ins":[],"acc":[62,63],"fix":["        delete victim;"],"missing":1},{"base":"dll-copyAssign","file":"DList.cpp","kind":"order","at":59,"del":2,"ins":["        tail->prev = n;","        tail->prev->next = n;"],"acc":[60,61],"fix":["        tail->prev->next = n;","        tail->prev = n;"]},{"base":"dll-mergeFrom","file":"DList.cpp","kind":"order","at":62,"del":2,"ins":["        p->prev = x;","        p->prev->next = x;"],"acc":[63,64],"fix":["        p->prev->next = x;","        p->prev = x;"]},{"base":"dll-splitAlternate","file":"DList.cpp","kind":"off1","at":54,"del":1,"ins":["    for (int k = 0; k <= 2; k++) {                // old content of a and b must go"],"acc":[55],"fix":["    for (int k = 0; k < 2; k++) {                // old content of a and b must go"]},{"base":"dll-insertAt","file":"DList.cpp","kind":"link","at":58,"del":1,"ins":[],"acc":[58,59],"fix":["    before->next = n;"],"missing":1},{"base":"dll-removeAt","file":"DList.cpp","kind":"leak","at":58,"del":1,"ins":[],"acc":[58,59],"fix":["    delete p;"],"missing":1},{"base":"dll-moveToFront","file":"DList.cpp","kind":"order","at":58,"del":2,"ins":["    p->next = head->next;         // link after head","    p->next->prev = p->prev;"],"acc":[59,60],"fix":["    p->next->prev = p->prev;","    p->next = head->next;         // link after head"]},{"base":"dll-swapWithNext","file":"DList.cpp","kind":"off1","at":54,"del":1,"ins":["    for (int i = 0; i <= index; i++)"],"acc":[55],"fix":["    for (int i = 0; i < index; i++)"]},{"base":"dll-removeDuplicates","file":"DList.cpp","kind":"leak","at":60,"del":1,"ins":[],"acc":[60,61],"fix":["                delete q;"],"missing":1},{"base":"list-addSorted","file":"IntList.cpp","kind":"link","at":96,"del":1,"ins":[],"acc":[96,97],"fix":["    curr->next = new IntNode(value, curr->next);"],"missing":1},{"base":"list-dropLast","file":"IntList.cpp","kind":"off1","at":107,"del":1,"ins":["    for (int i = 0; i <= n - k - 1; i++)"],"acc":[108],"fix":["    for (int i = 0; i < n - k - 1; i++)"]},{"base":"list-removeRange","file":"IntList.cpp","kind":"off1","at":91,"del":1,"ins":["        for (int i = 0; i <= count; i++) {"],"acc":[92],"fix":["        for (int i = 0; i < count; i++) {"]},{"base":"list-removeAll","file":"IntList.cpp","kind":"stop","at":96,"del":1,"ins":["    while (prev != NULL) {"],"acc":[97],"fix":["    while (prev->next != NULL) {"]},{"base":"list-removeDuplicates","file":"IntList.cpp","kind":"leak","at":95,"del":1,"ins":[],"acc":[95,96],"fix":["            delete tmp;"],"missing":1},{"base":"list-reverse","file":"IntList.cpp","kind":"stop","at":91,"del":1,"ins":["    while (curr->next != NULL) {"],"acc":[92],"fix":["    while (curr != NULL) {"]},{"base":"list-reverseBetween","file":"IntList.cpp","kind":"off1","at":92,"del":1,"ins":["    for (int i = 0; i <= m; i++) { before = curr; curr = curr->next; }"],"acc":[93],"fix":["    for (int i = 0; i < m; i++) { before = curr; curr = curr->next; }"]},{"base":"list-swapPairs","file":"IntList.cpp","kind":"order","at":99,"del":2,"ins":["        second->next = first;","        first->next = second->next;"],"acc":[100,101],"fix":["        first->next = second->next;","        second->next = first;"]},{"base":"list-partition","file":"IntList.cpp","kind":"link","at":94,"del":1,"ins":[],"acc":[94,95],"fix":["        curr->next = NULL;"],"missing":1},{"base":"list-splitHalf","file":"IntList.cpp","kind":"link","at":97,"del":1,"ins":[],"acc":[97,98],"fix":["    slow->next = NULL;"],"missing":1},{"base":"list-kthFromEnd","file":"IntList.cpp","kind":"off1","at":90,"del":1,"ins":["    for (int i = 0; i <= k; i++)"],"acc":[91],"fix":["    for (int i = 0; i < k; i++)"]},{"base":"node-deleteFirst","file":"solution.h","kind":"leak","at":22,"del":1,"ins":[],"acc":[22,23],"fix":["        delete t;"],"missing":1},{"base":"node-mergeSorted","file":"solution.h","kind":"link","at":17,"del":1,"ins":["        else                    { b = b->next; }"],"acc":[18],"fix":["        else                    { tail->next = b; b = b->next; }"]},{"base":"node-reverseRec","file":"solution.h","kind":"order","at":12,"del":2,"ins":["    head->next = nullptr;","    head->next->next = head;                     // old 2nd node now points back to me"],"acc":[13,14],"fix":["    head->next->next = head;                     // old 2nd node now points back to me","    head->next = nullptr;"]},{"base":"node-swapNodes","file":"solution.h","kind":"off1","at":13,"del":1,"ins":["    for (int k = 0; k <= i; k++) { prevA = a; a = a->next; }"],"acc":[14],"fix":["    for (int k = 0; k < i; k++) { prevA = a; a = a->next; }"]},{"base":"node-insertionSort","file":"solution.h","kind":"stop","at":10,"del":1,"ins":["    while (head->next != nullptr) {"],"acc":[11],"fix":["    while (head != nullptr) {"]},{"base":"dll-splice","file":"DList.cpp","kind":"link","at":60,"del":1,"ins":[],"acc":[60,61],"fix":["    before->next = first;"],"missing":1},{"base":"stk-equal","file":"solution.h","kind":"guard","at":19,"del":1,"ins":["    if (A.isEmpty() || !B.isEmpty()) eq = false;"],"acc":[20],"fix":["    if (!A.isEmpty() || !B.isEmpty()) eq = false;"]},{"base":"stk-insertAtBottom","file":"solution.h","kind":"guard","at":10,"del":1,"ins":["    if (!S.isEmpty()) {"],"acc":[11],"fix":["    if (S.isEmpty()) {"]},{"base":"stk-reverseRec","file":"solution.h","kind":"guard","at":19,"del":1,"ins":["    if (!S.isEmpty())"],"acc":[20],"fix":["    if (S.isEmpty())"]},{"base":"stk-sortRec","file":"solution.h","kind":"guard","at":9,"del":1,"ins":["    if (!S.isEmpty() || S.peek() <= x) {"],"acc":[10],"fix":["    if (S.isEmpty() || S.peek() <= x) {"]},{"base":"que-deleteLast","file":"solution.h","kind":"cmp","at":21,"del":1,"ins":["        if (v != X) seen++;"],"acc":[22],"fix":["        if (v == X) seen++;"]},{"base":"mix-reverseFirstK","file":"solution.h","kind":"off1","at":10,"del":1,"ins":["    for (int i = 0; i <= k; i++)"],"acc":[11],"fix":["    for (int i = 0; i < k; i++)"]},{"base":"parse-balanced","file":"solution.h","kind":"guard","at":15,"del":1,"ins":["            if (!s.isEmpty()) return false;"],"acc":[16],"fix":["            if (s.isEmpty()) return false;"]},{"base":"parse-postfix","file":"solution.h","kind":"cmp","at":17,"del":1,"ins":["            if (c != '+') s.push(op1 + op2);"],"acc":[18],"fix":["            if (c == '+') s.push(op1 + op2);"]},{"base":"impl-ll-core","file":"LinkedList_impl.h","kind":"leak","at":57,"del":1,"ins":[],"acc":[57,58],"fix":["    delete old;"],"missing":1},{"base":"impl-ll-rule3","file":"LinkedList_impl.h","kind":"tail","at":77,"del":1,"ins":[],"acc":[77,78],"fix":["        head = tail = NULL;"],"missing":1},{"base":"impl-ll-index","file":"LinkedList_impl.h","kind":"off1","at":108,"del":1,"ins":["    for (size_t i = 0; i <= index; i++)"],"acc":[109],"fix":["    for (size_t i = 0; i < index; i++)"]},{"base":"impl-deque-core","file":"Deque_impl.h","kind":"leak","at":56,"del":1,"ins":[],"acc":[56,57],"fix":["    delete n;"],"missing":1},{"base":"impl-astack-core","file":"ArrayStack_impl.h","kind":"leak","at":25,"del":1,"ins":[],"acc":[25,26],"fix":["    delete[] items;"],"missing":1},{"base":"impl-aqueue-count","file":"Queue_impl.h","kind":"guard","at":14,"del":1,"ins":["    if (!isEmpty())"],"acc":[15],"fix":["    if (isEmpty())"]},{"base":"impl-lstack-copy","file":"Stack_impl.h","kind":"order","at":29,"del":2,"ins":["        last = last->next;","        last->next = new StackNode<T>(p->item, nullptr);"],"acc":[30,31],"fix":["        last->next = new StackNode<T>(p->item, nullptr);","        last = last->next;"]},{"base":"impl-lqueue","file":"Queue_impl.h","kind":"leak","at":24,"del":1,"ins":[],"acc":[24,25],"fix":["    delete tmpNode;"],"missing":1},{"base":"comp-qfs","file":"QueueFromStacks.cpp","kind":"guard","at":7,"del":1,"ins":["    if (!stackOut.isEmpty()) {"],"acc":[8],"fix":["    if (stackOut.isEmpty()) {"]},{"base":"comp-loadBalancer","file":"LoadBalancer.cpp","kind":"leak","at":11,"del":1,"ins":[],"acc":[11,12],"fix":["    delete[] lines;      // destroys every Queue in the array"],"missing":1},{"base":"tree-countLeaves","file":"BinTree.cpp","kind":"base","at":66,"del":1,"ins":["    if (r == nullptr) return 1;"],"acc":[67],"fix":["    if (r == nullptr) return 0;"]},{"base":"tree-findSum","file":"BinTree.cpp","kind":"base","at":66,"del":1,"ins":["    if (r == nullptr) return 1;"],"acc":[67],"fix":["    if (r == nullptr) return 0;"]},{"base":"tree-getMax","file":"BinTree.cpp","kind":"side","at":68,"del":1,"ins":["        int left = getMax(r->right);"],"acc":[69],"fix":["        int left = getMax(r->left);"]},{"base":"tree-height","file":"BinTree.cpp","kind":"base","at":66,"del":1,"ins":["    if (r == nullptr) return 0;"],"acc":[67],"fix":["    if (r == nullptr) return -1;"]},{"base":"tree-countAtDepth","file":"BinTree.cpp","kind":"off1","at":68,"del":1,"ins":["    return countAtDepth(r->left, k) + countAtDepth(r->right, k - 1);"],"acc":[69],"fix":["    return countAtDepth(r->left, k - 1) + countAtDepth(r->right, k - 1);"]},{"base":"tree-printLevel","file":"BinTree.cpp","kind":"off1","at":72,"del":1,"ins":["    printLevel(r->left, k);"],"acc":[73],"fix":["    printLevel(r->left, k - 1);"]},{"base":"tree-isFull","file":"BinTree.cpp","kind":"base","at":66,"del":1,"ins":["    if (r == nullptr) return false;"],"acc":[67],"fix":["    if (r == nullptr) return true;"]},{"base":"tree-mirror","file":"BinTree.cpp","kind":"side","at":70,"del":1,"ins":["    mirror(r->right);"],"acc":[71],"fix":["    mirror(r->left);"]},{"base":"tree-pruneLeaves","file":"BinTree.cpp","kind":"leak","at":68,"del":1,"ins":[],"acc":[68,69],"fix":["        delete r;"],"missing":1},{"base":"tree-equals","file":"BinTree.cpp","kind":"logic","at":67,"del":1,"ins":["    return a->data == b->data || equals(a->left, b->left) && equals(a->right, b->right);"],"acc":[68],"fix":["    return a->data == b->data && equals(a->left, b->left) && equals(a->right, b->right);"]},{"base":"tree-hasPathSum","file":"BinTree.cpp","kind":"base","at":66,"del":1,"ins":["    if (r == nullptr) return true;"],"acc":[67],"fix":["    if (r == nullptr) return false;"]},{"base":"tree-isBST","file":"BinTree.cpp","kind":"base","at":66,"del":1,"ins":["    if (r == nullptr) return false;"],"acc":[67],"fix":["    if (r == nullptr) return true;"]},{"base":"bst-add","file":"SortedTree.cpp","kind":"side","at":68,"del":1,"ins":["    else if (value < r->data) addR(r->right, value);"],"acc":[69],"fix":["    else if (value < r->data) addR(r->left, value);"]},{"base":"bst-contains","file":"SortedTree.cpp","kind":"base","at":67,"del":1,"ins":["    if (r == nullptr) return true;"],"acc":[68],"fix":["    if (r == nullptr) return false;"]},{"base":"bst-getMinMax","file":"SortedTree.cpp","kind":"side","at":68,"del":1,"ins":["    return getMin(r->right);"],"acc":[69],"fix":["    return getMin(r->left);"]},{"base":"bst-remove","file":"SortedTree.cpp","kind":"leak","at":78,"del":1,"ins":[],"acc":[78,79],"fix":["        delete old;"],"missing":1},{"base":"bst-countRange","file":"SortedTree.cpp","kind":"base","at":67,"del":1,"ins":["    if (r == nullptr) return 1;"],"acc":[68],"fix":["    if (r == nullptr) return 0;"]},{"base":"bst-kthSmallest","file":"SortedTree.cpp","kind":"base","at":67,"del":1,"ins":["    if (r == nullptr) return 0;"],"acc":[68],"fix":["    if (r == nullptr) return -1;"]},{"base":"bst-floorCeil","file":"SortedTree.cpp","kind":"cmp","at":65,"del":1,"ins":["        if (r->data != value) return value;"],"acc":[66],"fix":["        if (r->data == value) return value;"]},{"base":"bst-trim","file":"SortedTree.cpp","kind":"side","at":81,"del":1,"ins":["        trim(r->right, lo, hi);"],"acc":[82],"fix":["        trim(r->left, lo, hi);"]},{"base":"tree-traversals","file":"BinTree.cpp","kind":"side","at":69,"del":1,"ins":["    printPreorder(r->right);"],"acc":[70],"fix":["    printPreorder(r->left);"]},{"base":"tree-levelOrder","file":"BinTree.cpp","kind":"side","at":67,"del":1,"ins":["        if (p->right != nullptr) q.push_back(p->left);"],"acc":[68],"fix":["        if (p->left != nullptr) q.push_back(p->left);"]},{"base":"tree-countLeftChildren","file":"BinTree.cpp","kind":"base","at":66,"del":1,"ins":["    if (r == nullptr) return 1;"],"acc":[67],"fix":["    if (r == nullptr) return 0;"]},{"base":"tree-levelWeightedSum","file":"BinTree.cpp","kind":"base","at":66,"del":1,"ins":["    if (r == nullptr) return 1;"],"acc":[67],"fix":["    if (r == nullptr) return 0;"]},{"base":"tree-countEvenInner","file":"BinTree.cpp","kind":"side","at":68,"del":1,"ins":["    return here + countEvenInner(r->right) + countEvenInner(r->right);"],"acc":[69],"fix":["    return here + countEvenInner(r->left) + countEvenInner(r->right);"]},{"base":"tree-printLeaves","file":"BinTree.cpp","kind":"side","at":76,"del":1,"ins":["    printLeaves(r->right);"],"acc":[77],"fix":["    printLeaves(r->left);"]},{"base":"tree-toString","file":"BinTree.cpp","kind":"side","at":68,"del":1,"ins":["    return \"(\" + to_string(r->data) + \", \" + toString(r->right) + \", \" + toString(r->right) + \")\";"],"acc":[69],"fix":["    return \"(\" + to_string(r->data) + \", \" + toString(r->left) + \", \" + toString(r->right) + \")\";"]},{"base":"tree-isBalanced","file":"BinTree.cpp","kind":"side","at":67,"del":1,"ins":["    int hl = balancedHeight(r->right);"],"acc":[68],"fix":["    int hl = balancedHeight(r->left);"]},{"base":"tree-isComplete","file":"BinTree.cpp","kind":"base","at":66,"del":1,"ins":["    if (r == nullptr) return 1;"],"acc":[67],"fix":["    if (r == nullptr) return 0;"]},{"base":"tree-collapseSingles","file":"BinTree.cpp","kind":"leak","at":72,"del":1,"ins":[],"acc":[72,73],"fix":["        delete old;"],"missing":1},{"base":"tree-fillToLevel","file":"BinTree.cpp","kind":"side","at":68,"del":1,"ins":["    fillToLevel(r->right, level + 1, n);"],"acc":[69],"fix":["    fillToLevel(r->left, level + 1, n);"]},{"base":"tree-prunePathSum","file":"BinTree.cpp","kind":"dangle","at":69,"del":1,"ins":[],"acc":[69,70],"fix":["        r = nullptr;"],"missing":1},{"base":"tree-copy","file":"BinTree.cpp","kind":"side","at":67,"del":1,"ins":["    return new TreeNode(r->data, copy(r->right), copy(r->right));"],"acc":[68],"fix":["    return new TreeNode(r->data, copy(r->left), copy(r->right));"]},{"base":"tree-diameter","file":"BinTree.cpp","kind":"base","at":68,"del":1,"ins":["    if (r == nullptr) return 0;"],"acc":[69],"fix":["    if (r == nullptr) return -1;"]},{"base":"bst-removeMin","file":"SortedTree.cpp","kind":"leak","at":73,"del":1,"ins":[],"acc":[73,74],"fix":["        delete old;"],"missing":1},{"base":"bst-toList","file":"SortedTree.cpp","kind":"side","at":68,"del":1,"ins":["    toList(r->right, out);"],"acc":[69],"fix":["    toList(r->left, out);"]},{"base":"bst-rangeList","file":"SortedTree.cpp","kind":"side","at":70,"del":1,"ins":["    if (r->data > lo) rangeList(r->right, lo, hi, out);       // smaller values may still be >= lo"],"acc":[71],"fix":["    if (r->data > lo) rangeList(r->left, lo, hi, out);       // smaller values may still be >= lo"]},{"base":"bst-depthOf","file":"SortedTree.cpp","kind":"cmp","at":77,"del":1,"ins":["        if (value != r->data) break;"],"acc":[78],"fix":["        if (value == r->data) break;"]},{"base":"bst-closest","file":"SortedTree.cpp","kind":"cmp","at":68,"del":1,"ins":["        if (d < bd || (d != bd && r->data < best)) best = r->data;"],"acc":[69],"fix":["        if (d < bd || (d == bd && r->data < best)) best = r->data;"]},{"base":"bst-rule3","file":"SortedTree.cpp","kind":"side","at":77,"del":1,"ins":["    return new TreeNode(r->data, copy(r->right), copy(r->right));"],"acc":[78],"fix":["    return new TreeNode(r->data, copy(r->left), copy(r->right));"]},{"base":"iter-preorder","file":"BinTree.cpp","kind":"side","at":67,"del":1,"ins":["        if (p->left != NULL) s.push(p->right);   // right first, so that left comes out first"],"acc":[68],"fix":["        if (p->right != NULL) s.push(p->right);   // right first, so that left comes out first"]},{"base":"iter-postorder","file":"BinTree.cpp","kind":"side","at":67,"del":1,"ins":["        if (p->right != NULL) s1.push(p->left);"],"acc":[68],"fix":["        if (p->left != NULL) s1.push(p->left);"]},{"base":"iter-levels","file":"BinTree.cpp","kind":"off1","at":65,"del":1,"ins":["        for (int i = 0; i <= n; i++) {"],"acc":[66],"fix":["        for (int i = 0; i < n; i++) {"]},{"base":"iter-maxWidth","file":"BinTree.cpp","kind":"off1","at":67,"del":1,"ins":["        for (int i = 0; i <= n; i++) {"],"acc":[68],"fix":["        for (int i = 0; i < n; i++) {"]},{"base":"iter-zigzag","file":"BinTree.cpp","kind":"side","at":72,"del":1,"ins":["            if (p->right != NULL) q.push(p->left);"],"acc":[73],"fix":["            if (p->left != NULL) q.push(p->left);"]},{"base":"iter-rightView","file":"BinTree.cpp","kind":"side","at":69,"del":1,"ins":["            if (p->right != NULL) q.push(p->left);"],"acc":[70],"fix":["            if (p->left != NULL) q.push(p->left);"]},{"base":"iter-minDepth","file":"BinTree.cpp","kind":"off1","at":67,"del":1,"ins":["        for (int i = 0; i <= n; i++) {"],"acc":[68],"fix":["        for (int i = 0; i < n; i++) {"]},{"base":"iter-isComplete","file":"BinTree.cpp","kind":"side","at":71,"del":1,"ins":["            q.push(p->right);"],"acc":[72],"fix":["            q.push(p->left);"]},{"base":"iter-countLeaves","file":"BinTree.cpp","kind":"side","at":68,"del":1,"ins":["        if (p->right != NULL) s.push(p->left);"],"acc":[69],"fix":["        if (p->left != NULL) s.push(p->left);"]},{"base":"hard-maxPathSum","file":"BinTree.cpp","kind":"side","at":67,"del":1,"ins":["    if (r->left == NULL) return r->data + maxPathSum(r->left);"],"acc":[68],"fix":["    if (r->left == NULL) return r->data + maxPathSum(r->right);"]},{"base":"hard-printPaths","file":"BinTree.cpp","kind":"side","at":72,"del":1,"ins":["    printPaths(r->right, path + \" \");"],"acc":[73],"fix":["    printPaths(r->left, path + \" \");"]},{"base":"hard-removeSubtree","file":"BinTree.cpp","kind":"side","at":72,"del":1,"ins":["    return removeSubtree(r->right, val) || removeSubtree(r->right, val);"],"acc":[73],"fix":["    return removeSubtree(r->left, val) || removeSubtree(r->right, val);"]},{"base":"hard-lca","file":"BinTree.cpp","kind":"side","at":68,"del":1,"ins":["    return r->data == val || containsVal(r->right, val) || containsVal(r->right, val);"],"acc":[69],"fix":["    return r->data == val || containsVal(r->left, val) || containsVal(r->right, val);"]},{"base":"hard-isSubtree","file":"BinTree.cpp","kind":"logic","at":67,"del":1,"ins":["    return a->data == b->data || sameTree(a->left, b->left) && sameTree(a->right, b->right);"],"acc":[68],"fix":["    return a->data == b->data && sameTree(a->left, b->left) && sameTree(a->right, b->right);"]},{"base":"hard-mergeWith","file":"BinTree.cpp","kind":"side","at":69,"del":1,"ins":["    mergeWith(r->right, o->left);"],"acc":[70],"fix":["    mergeWith(r->left, o->left);"]},{"base":"hard-isSymmetric","file":"BinTree.cpp","kind":"logic","at":68,"del":1,"ins":["    return a->data == b->data || isMirror(a->left, b->right) && isMirror(a->right, b->left);"],"acc":[69],"fix":["    return a->data == b->data && isMirror(a->left, b->right) && isMirror(a->right, b->left);"]},{"base":"hard-printAncestors","file":"BinTree.cpp","kind":"side","at":69,"del":1,"ins":["    if (printAncestors(r->right, val) || printAncestors(r->right, val)) {"],"acc":[70],"fix":["    if (printAncestors(r->left, val) || printAncestors(r->right, val)) {"]},{"base":"hard-doubleTree","file":"BinTree.cpp","kind":"side","at":67,"del":1,"ins":["    doubleTree(r->right);               // first the ORIGINAL subtrees ..."],"acc":[68],"fix":["    doubleTree(r->left);               // first the ORIGINAL subtrees ..."]},{"base":"hard-deepestLeavesSum","file":"BinTree.cpp","kind":"side","at":78,"del":1,"ins":["    deepestLeavesSum(r->right, depth + 1, maxDepth, sum);"],"acc":[79],"fix":["    deepestLeavesSum(r->left, depth + 1, maxDepth, sum);"]},{"base":"avl-double","file":"AVLTree.cpp","kind":"side","at":96,"del":1,"ins":["    rotateLeft(k3->right);"],"acc":[97],"fix":["    rotateLeft(k3->left);"]},{"base":"avl-balance","file":"AVLTree.cpp","kind":"side","at":113,"del":1,"ins":["    } else if (height(t->right) - height(t->right) > MAX_IMBALANCE) {"],"acc":[114],"fix":["    } else if (height(t->right) - height(t->left) > MAX_IMBALANCE) {"]},{"base":"avl-remove","file":"AVLTree.cpp","kind":"leak","at":145,"del":1,"ins":[],"acc":[145,146],"fix":["        delete old;"],"missing":1},{"base":"avl-isAVL","file":"AVLTree.cpp","kind":"side","at":70,"del":1,"ins":["    if (!isAVL(t->right, lo, t->key, hl)) return false;"],"acc":[71],"fix":["    if (!isAVL(t->left, lo, t->key, hl)) return false;"]},{"base":"avl-minNodes","file":"AVLTree.cpp","kind":"cmp","at":62,"del":1,"ins":["    if (h != 0) return 1;"],"acc":[63],"fix":["    if (h == 0) return 1;"]},{"base":"rank-rank","file":"RankTree.cpp","kind":"side","at":72,"del":1,"ins":["            r += sz(p->right) + 1;      // the left subtree and p are all < k"],"acc":[73],"fix":["            r += sz(p->left) + 1;      // the left subtree and p are all < k"]},{"base":"rank-select","file":"RankTree.cpp","kind":"side","at":68,"del":1,"ins":["        int L = sz(p->right);"],"acc":[69],"fix":["        int L = sz(p->left);"]},{"base":"rank-rebuild","file":"RankTree.cpp","kind":"side","at":74,"del":1,"ins":["    collect(n->right, out);"],"acc":[75],"fix":["    collect(n->left, out);"]},{"base":"rank-removeMove","file":"RankTree.cpp","kind":"leak","at":96,"del":1,"ins":[],"acc":[96,97],"fix":["        delete old;"],"missing":1}];
// ============================================================
//  Find the bug: a correct reference solution with ONE realistic bug
//  (generated + verified by tools/mkbugs.js). Find the line, fix it, Evaluate.
// ============================================================
FAM('bug-algo', 'Find the bug: algorithms on a given class', 'bugfix', 'Correct code with exactly one bug. Read it like an examiner: find the line, then fix it.');
FAM('bug-adt', 'Find the bug: Stack / Queue clients', 'bugfix', 'Correct code with exactly one bug — usually a condition.');
FAM('bug-impl', 'Find the bug: implementations', 'bugfix', 'A whole class that is correct except for one spot.');
const BUG_KIND = {
  leak: 'a node / array is never deleted', tail: 'a pointer is not reset', off1: 'a loop runs one time too many or too few',
  stop: 'a loop stops at the wrong node', order: 'two lines are in the wrong order', link: 'a link is never set',
  guard: 'a condition is inverted', side: 'the recursion goes into the wrong subtree', base: 'a base case returns the wrong value', logic: '&& and || are mixed up', dangle: 'a pointer still points to a deleted node', cmp: 'a comparison is wrong', shadow: 'a member is never set', skip: 'a link skips the wrong node',
};
for (const b of (typeof BUG_PATCHES !== 'undefined' ? BUG_PATCHES : [])) {
  const B = BANK.find(q => q.id === b.base); if (!B) continue;
  const fam = B.type === 'adt' ? 'bug-adt' : B.type === 'impl' ? 'bug-impl' : 'bug-algo';
  const files = B.files.map(f => {
    if (f.locked) return f;
    const L = f.solution.split('\n');
    const code = f.name === b.file ? L.slice(0, b.at).concat(b.ins, L.slice(b.at + b.del)).join('\n') : f.solution;
    return Object.assign({}, f, { starter: code });
  });
  const fixed = b.fix.map(x => x.trim()).join('\n');
  const where = b.missing ? `between lines ${b.acc[0]} and ${b.acc[1]} of ${b.file}` : b.acc.length === 2 ? `lines ${b.acc[0]}–${b.acc[1]} of ${b.file}` : `line ${b.acc[0]} of ${b.file}`;
  Q(Object.assign({}, B, {
    id: 'bug-' + B.id, fam, type: 'bugfix', baseType: B.type, baseId: B.id, title: B.title, files,
    bug: { file: b.file, acc: b.acc, kind: b.kind, missing: !!b.missing, fix: b.fix },
    desc: `<p class="bugtask"><b>This code has exactly ONE bug.</b> Find it, put the cursor on it and press <b>🎯 Is it this line?</b>, then fix it and Evaluate. Everything else is correct.</p>` + B.desc,
    hints: [`Kind of bug: ${BUG_KIND[b.kind] || 'one line'}. Run the smallest failing test in your head.`, `It is at ${where}.`, (b.missing ? 'Missing line:\n' : 'Correct version:\n') + fixed],
  }));
}
// ================= Tactics: how to approach a question before writing code =================
// PATTERNS: the recurring shapes of lab questions. QPAT/FAMPAT map every question to its pattern(s).
const PATTERNS = {
  // ---------------- lists, stacks, queues
  'walk': { lab: 1, name: 'Walk and look', see: 'size, contains, sum, isSorted, equals — reads the list, changes nothing',
    shape: 'One walker from the first node to NULL (or to the tail sentinel). Do the work inside the loop.',
    sig: 'no helper needed; a pointer p = head (or head->next with a dummy head)',
    trace: ['empty list', 'one node', 'the answer is at the LAST node'],
    traps: ['with a dummy head the first real node is head->next', 'p->next != NULL stops one node early — p != NULL visits every node'] },
  'before': { lab: 1, name: 'Stop one node BEFORE', see: 'insert/delete at a position, removeRange, addSorted, deleteBack — you must change the link INTO a node',
    shape: 'A singly linked node cannot reach its predecessor, so stop at the node before the target (look at p->next), or walk prev + cur together.',
    sig: 'prev/cur pair, or p with tests on p->next; a dummy head removes the "first node" special case',
    trace: ['empty list', 'the target is the FIRST node', 'the target is the LAST node', 'target missing'],
    traps: ['write down where p is when the loop ends (the postcondition) before the body', 'save the node to delete before relinking, delete it after', 'head changes → the first node is a special case unless you have a dummy'] },
  'remove-many': { lab: 1, name: 'Remove while walking', see: 'removeAll, removeDuplicates, removeEveryOther',
    shape: 'Like "stop before", but after a removal do NOT advance — the new p->next has not been checked yet.',
    sig: 'p stays, only p->next changes; advance only in the else-branch',
    trace: ['two matches in a row', 'all nodes match', 'match at the end'],
    traps: ['advancing after a delete skips the next node', 'removing the head repeatedly (loop, not if)'] },
  'relink': { lab: 1, name: 'Relink, do not copy', see: 'reverse, switchPairs, rotate, moveToFront, transfer, swapNodes',
    shape: 'Draw before/after. List every link that changes; save the pointers you will lose BEFORE overwriting them; then rewrite the links in an order that never loses a node.',
    sig: 'usually 2–3 named pointers (prev, cur, next) — name them after what they point to',
    trace: ['0, 1, 2 nodes', 'odd length (switchPairs)', 'the operation touches head/tail'],
    traps: ['swapping data instead of nodes when the question says "relink"', 'forgetting to update head/tail (and prev in a dll — coupled pairs)'] },
  'two-lists': { lab: 1, name: 'Two lists at once', see: 'interleave, partition, splitHalf, mergeSorted, takeOdds',
    shape: 'One walker per list plus a TAIL pointer for the list you build. Append = tail->next = node; tail = node.',
    sig: 'a dummy head for the result list saves every first-node special case',
    trace: ['one list empty', 'different lengths', 'all elements go to one side'],
    traps: ['terminating the built list (tail->next = NULL)', 'the other list keeps pointing to moved nodes'] },
  'runner': { lab: 1, name: 'Two speeds / fixed gap', see: 'middle, kthFromEnd, hasCycle, isPalindrome',
    shape: 'slow moves 1, fast moves 2 (middle, cycle), or start the second walker k nodes later (k-th from end).',
    sig: 'two pointers; check fast and fast->next before moving fast twice',
    trace: ['length 1, 2, 3', 'k = length', 'k > length'],
    traps: ['fast->next->next on a NULL fast->next', 'even length: which middle does the question want?'] },
  'dll': { lab: 1, name: 'Doubly linked: four links', see: 'any insert/remove/move in a doubly linked list',
    shape: 'Insert: 2 links of the new node, then neighbour->next and neighbour->prev. Remove: prev->next and next->prev. With sentinels there are no NULL checks.',
    sig: 'name the neighbours (a = before, b = after) before touching anything',
    trace: ['first real node', 'last real node', 'single node'],
    traps: ['updating next but not prev (coupled pointer pair)', 'with sentinels: empty is head->next == tail, not NULL'] },
  'adt-temp': { lab: 1, name: 'Restricted interface: temp + restore', see: 'only push/pop/top/isEmpty (or enqueue/dequeue): count, find, remove, compare',
    shape: 'Move elements into a temporary stack/queue while you inspect them, then move them back. A stack reverses the order, a queue keeps it.',
    sig: 'one temp ADT; at the end the original must be exactly as before (unless the task changes it)',
    trace: ['empty', 'one element', 'the element is at the bottom'],
    traps: ['forgetting to restore', 'stack → stack reverses twice = restored, stack → queue does not', 'no extra structure allowed → use recursion instead'] },
  'adt-rec': { lab: 1, name: 'Recursion as hidden storage', see: 'insertAtBottom, reverse a stack, sort a stack, printBackwards — "no extra data structure"',
    shape: 'pop x; recurse on the smaller stack; push x back (or do the work in between). The call stack holds the popped values.',
    sig: 'void f(Stack &s, …) — the stack by reference',
    trace: ['empty stack', 'one element', 'two elements'],
    traps: ['base case = empty stack', 'push back AFTER the recursive call', 'reverse = for each popped x: reverse rest, then insertAtBottom(x)'] },
  'scan-stack': { lab: 1, name: 'Scan with a stack', see: 'balanced brackets, postfix, next greater element, undo/redo',
    shape: 'Walk the input once; push what is still waiting for its partner; pop when the partner arrives.',
    sig: 'one stack, one loop over the input',
    trace: ['empty input', 'unmatched opener at the end', 'closer with an empty stack'],
    traps: ['check isEmpty before pop/top', 'what is left on the stack at the end decides the answer'] },
  'class-impl': { lab: 1, name: 'Implement a class', see: 'constructor, destructor, copy constructor, operator=, push/pop/insert of an ADT',
    shape: 'Write the INVARIANT first (what head/tail/size/front/rear always mean), then make every function keep it. Rule of three: copy ctor = init + copy; operator= = self-check, clear, copy, return *this.',
    sig: 'a private copyFrom / clear helper used by both copy constructor and operator=',
    trace: ['empty object', 'one element', 'copy of an empty object', 'a = a'],
    traps: ['a new object has no sentinels yet (copy constructor must create them)', 'operator= must not delete the sentinels it then uses', 'size/count updated on every path'] },

  // ---------------- trees, heaps, AVL
  'up': { lab: 2, name: 'Answer comes UP (return value)', see: 'count, sum, max, height, isFull, equals, isSymmetric — the answer for a node is built from its children\'s answers',
    shape: 'Base case for NULL (what is the answer of an empty tree?). For a node: get the children\'s answers, combine with this node. Trust the recursion.',
    sig: 'T f(const Node *r) const — public f() calls f(root)',
    trace: ['empty tree', 'one node', 'a chain (one child everywhere)'],
    traps: ['use r, not root, inside the helper', 'do not throw away the recursive return value', 'NULL\'s answer must make the leaf correct (height: -1 → leaf 0)'] },
  'up2': { lab: 2, name: 'Two answers come UP', see: 'isBalanced, diameter, isAVL, deepest… — one recursion has to report two things',
    shape: 'Return one answer, pass the other back through a reference parameter (or return a sentinel like -1 for "invalid"). Calling height() at every node instead makes it O(n²).',
    sig: 'int f(const Node *r, int &best) const  or  bool f(const Node *r, int &h) const',
    trace: ['empty', 'one node', 'unbalanced deep down but balanced at the root'],
    traps: ['a helper that is O(n) called at every node = O(n²)', 'set the reference on EVERY return path'] },
  'down': { lab: 2, name: 'Info goes DOWN (parameter)', see: 'depth, level k, path sum, range (lo, hi), path so far — the node needs something only its ancestors know',
    shape: 'Add a parameter that the parent fills in: depth + 1, sum - data, (lo, data), path + " ". Each call gets its own copy, so siblings do not interfere.',
    sig: 'void/T f(const Node *r, int depth) const',
    trace: ['empty', 'the root itself (depth 0)', 'a node with ONE child (is it a leaf?)'],
    traps: ['leaf = no children, NOT "r == NULL" (path sums!)', 'value parameter for things that go down, reference only for shared totals'] },
  'acc': { lab: 2, name: 'Shared counter (int&)', see: 'numberNodes, k-th smallest, "stop after k", collect into a list',
    shape: 'A variable created ONCE in the public function and passed by reference to every call, so all calls see the same value.',
    sig: 'void f(Node *r, int &n) — public: int n = start; f(root, n);',
    trace: ['empty', 'one node', 'k = 1 and k = size'],
    traps: ['passing n++ to an int& does not compile — pass n, change it inside', 'a value parameter here resets for every subtree'] },
  'shape': { lab: 2, name: 'Change the shape through *&', see: 'insert, remove, removeLeaves, trim, tighten, removeSubtree, rotations — a parent link must change',
    shape: 'Helper takes Node *&r: assigning r = … changes the parent\'s left/right (or root) directly. new/delete happen at r.',
    sig: 'void f(Node *&r, …)',
    trace: ['empty', 'the change happens at the ROOT', 'a leaf vs a node with one child'],
    traps: ['delete the node AFTER saving what you still need (its children)', 'recurse on r->left / r->right (themselves references), not on copies', 'every new needs a path to delete (leaks)'] },
  'two-trees': { lab: 2, name: 'Two trees in parallel', see: 'equals, isSubtree, mergeWith, copy, operator=, isMirror',
    shape: 'Walk both trees with one call: f(a, b). Handle "both NULL", "one NULL", then compare and recurse on matching children (or crosswise for mirror).',
    sig: 'bool f(const Node *a, const Node *b) const — other.root is accessible (same class)',
    trace: ['both empty', 'one empty', 'same values, different shape'],
    traps: ['"one NULL" must be checked before touching ->data', 'isSubtree = two recursions: find a start, then compare'] },
  'order': { lab: 2, name: 'Where the work line goes (pre / in / post)', see: 'printing, numbering, toString, printAncestors, doubleTree, mirror, delete',
    shape: 'The same three lines — left call, this node, right call — in a different order. Pre: before the calls; in: between; post: after (and "on the way back up").',
    sig: 'void f(… *r …)',
    trace: ['3-node tree: write the expected output by hand first'],
    traps: ['deleting must be post-order (children first)', 'doubleTree: insert the copy AFTER recursing, or you recurse into it forever'] },
  'bfs': { lab: 2, name: 'Queue = level order (BFS)', see: 'level order, per-level work, width, zigzag, right view, min depth, isComplete',
    shape: 'push root; while not empty: pop, work, push children. For per-level work: n = q.size() at the start of a level, process exactly n nodes.',
    sig: 'no helper, no recursion: queue<const Node*>',
    trace: ['empty tree', 'a chain', 'the last level half full'],
    traps: ['const Node* in a const function', 'check NULL before pushing (unless the algorithm needs NULLs, like isComplete)'] },
  'stack-iter': { lab: 2, name: 'Stack = your own call stack', see: 'iterative pre/in/post-order, DFS without recursion',
    shape: 'Pre-order: pop, work, push right then left. In-order: go left pushing, pop, work, go right. Post-order: reverse of node-right-left (two stacks).',
    sig: 'stack<const Node*>',
    trace: ['empty', 'left chain', 'right chain'],
    traps: ['LIFO: push the child you want LATER first'] },
  'bst-path': { lab: 2, name: 'BST: walk ONE path', see: 'contains, min/max, successor, floor/ceiling, lca in a BST, rank/select, closest',
    shape: 'Compare with the node and go left OR right — never both. Remember the best candidate seen so far when you turn (successor/floor/ceiling).',
    sig: 'a loop with a pointer is often simpler than recursion; O(height)',
    trace: ['value smaller than everything', 'larger than everything', 'equal to a node / between two nodes'],
    traps: ['visiting both subtrees makes it O(n) and loses the point', 'strict vs non-strict comparison decides equal values'] },
  'bst-prune': { lab: 2, name: 'BST: visit only the useful part', see: 'countRange, rangeList, trim, countLess in a heap',
    shape: 'Recurse into a subtree only if it can contain an answer: go left only if lo < data, right only if data < hi.',
    sig: 'f(r, lo, hi)',
    trace: ['range below all keys', 'range covering everything', 'lo == hi'],
    traps: ['the order of the three parts decides the output order (in-order = sorted)'] },
  'bst-sorted': { lab: 2, name: 'In-order of a BST is sorted', see: 'isBST (alternative), k-th smallest, toList, second largest, rebuild balanced/complete',
    shape: 'In-order traversal hands you the keys in increasing order; turn the problem into "the k-th element of a sorted sequence" or "build from a sorted array".',
    sig: 'in-order with a counter (int&) or into a list/vector; build(lo, hi) picks a root index',
    trace: ['empty', '1 and 2 nodes', 'sizes that are not 2^k - 1 (complete tree shape)'],
    traps: ['checking only parent–child pairs is NOT enough for isBST', 'complete tree root index ≠ middle'] },
  'heap': { lab: 2, name: 'Array heap: index math + moving a hole', see: 'insert, deleteMin, buildHeap, decreaseKey, removeAt, heapsort, d-ary heaps',
    shape: 'Root at 1: children 2i, 2i+1, parent i/2 (0-based: 2i+1, 2i+2, (i-1)/2). Keep the moving value in tmp, shift the others into the hole, write tmp once.',
    sig: 'bubbleUp(hole) / bubbleDown(hole) as loops',
    trace: ['one element', 'the node with only ONE child', 'equal keys'],
    traps: ['bubbleDown: pick the smaller child, and check that the right child exists', 'buildHeap goes from size/2 DOWN to 1', 'which direction can the change break the order?'] },
  'avl': { lab: 2, name: 'AVL: 3 links + 2 heights through *&', see: 'rotations, balance, insert, remove',
    shape: 'Draw k1, k2 and the moving middle subtree. Rotate (3 link changes), update heights bottom-up (the lower node first), assign the new root to the *& parameter.',
    sig: 'void rotate(AVLNode *&k)',
    trace: ['3-node chain', 'the middle subtree is not empty', 'rotation below the root (parent link)'],
    traps: ['height of NULL is -1', 'insert/remove: balance(t) on EVERY return path, after the recursive call'] },
  'meta': { lab: 2, name: 'Keep stored metadata correct', see: 'height/size/subsize fields, rebuilds, augmented trees',
    shape: 'Every node on a changed path needs its fields recomputed AFTER its children are final — i.e. on the way back up of the recursion.',
    sig: 'a small update(n) helper; call it after the recursive call',
    trace: ['insert a duplicate (nothing changes)', 'remove with two children', 'rebuild sizes 1..7'],
    traps: ['updating before the recursion uses old child values', 'nodes moved by a relink also need updating'] },
  'functor': { lab: 2, name: 'Compare only through the functor', see: 'template <class Comparator> classes, std::less / std::greater',
    shape: 'Replace every a < b with cmp(a, b). Equal means !cmp(a, b) && !cmp(b, a). Never use == on the elements.',
    sig: 'Comparator cmp; member, called like a function',
    trace: ['std::greater (reverse order)', 'a comparator where different values are "equal"'],
    traps: ['== or < sneaking back in'] },
};

const FAMPAT = {
  'list-walk': ['walk'], 'node-basics': ['walk'], 'list-before': ['before'], 'list-remove': ['remove-many', 'before'], 'list-reverse': ['relink'],
  'list-relink': ['relink'], 'list-two': ['two-lists'], 'list-runner': ['runner'], 'node-surgery': ['before', 'relink'], 'hard-relink': ['relink'],
  'drill-node': ['relink'], 'drill-dll': ['dll'], 'drill-cond': ['before'], 'dll-ops': ['dll'], 'dll-ends': ['dll', 'walk'], 'dll-sorted': ['dll', 'before'],
  'stk-scan': ['adt-temp'], 'stk-rec': ['adt-rec'], 'que-sentinel': ['adt-temp'], 'mix': ['adt-temp', 'adt-rec'], 'sq-more': ['adt-temp'], 'parse': ['scan-stack'],
  'app-mono': ['scan-stack'], 'app-stack': ['scan-stack'], 'app-queue': ['adt-temp'],
  'impl-ll': ['class-impl'], 'impl-deque': ['class-impl'], 'impl-circ': ['class-impl'], 'impl-array': ['class-impl'], 'impl-aqueue': ['class-impl'],
  'impl-linked': ['class-impl'], 'impl-lqueue': ['class-impl'], 'impl-comp': ['class-impl', 'adt-temp'], 'impl-comp2': ['class-impl'], 'list16': ['class-impl'],
  'tree-rec': ['up'], 'tree-more': ['up'], 'tree-iter': ['bfs'], 'tree-hard': ['up'], 'bst-ops': ['bst-path'], 'bst-more': ['bst-sorted'],
  'avl': ['avl'], 'heap': ['heap'], 'aug-tree': ['meta'],
};
const QPAT = {
  'list-removeAll': ['remove-many'], 'list-removeDuplicates': ['remove-many'], 'node-removeDups': ['remove-many'], 'node-hasCycle': ['runner'], 'node-mergeSorted': ['two-lists'],
  'node-reverseRec': ['relink', 'adt-rec'], 'dll-mergeFrom': ['dll', 'two-lists'], 'dll-splitAlternate': ['dll', 'two-lists'], 'dll-copyAssign': ['class-impl', 'dll'],
  'tree-countAtDepth': ['down'], 'tree-printLevel': ['down'], 'tree-mirror': ['order', 'shape'], 'tree-pruneLeaves': ['shape'], 'tree-equals': ['two-trees'],
  'tree-hasPathSum': ['down'], 'tree-isBST': ['down', 'bst-sorted'], 'tree-traversals': ['order'], 'tree-levelOrder': ['bfs'], 'tree-levelWeightedSum': ['down'],
  'tree-printLeaves': ['order'], 'tree-toString': ['order'], 'tree-isBalanced': ['up2'], 'tree-isComplete': ['up2', 'bfs'], 'tree-collapseSingles': ['shape'],
  'tree-fillToLevel': ['shape', 'down'], 'tree-prunePathSum': ['shape', 'down'], 'tree-copy': ['two-trees'], 'tree-diameter': ['up2'],
  'bst-add': ['shape', 'bst-path'], 'bst-remove': ['shape', 'bst-path'], 'bst-countRange': ['bst-prune'], 'bst-kthSmallest': ['bst-sorted', 'acc'], 'bst-trim': ['shape', 'bst-prune'],
  'bst-buildBalanced': ['bst-sorted', 'shape'], 'bst-removeMin': ['shape', 'bst-path'], 'bst-rangeList': ['bst-prune'], 'bst-depthOf': ['bst-path'], 'bst-closest': ['bst-path'], 'bst-rule3': ['two-trees', 'class-impl'],
  'iter-inorder': ['stack-iter'], 'iter-preorder': ['stack-iter'], 'iter-postorder': ['stack-iter'], 'iter-countLeaves': ['stack-iter'],
  'hard-printPaths': ['down'], 'hard-removeSubtree': ['shape'], 'hard-lca': ['up'], 'hard-isSubtree': ['two-trees'], 'hard-mergeWith': ['two-trees', 'shape'],
  'hard-flatten': ['shape', 'order'], 'hard-isSymmetric': ['two-trees'], 'hard-printAncestors': ['order', 'up'], 'hard-doubleTree': ['order', 'shape'],
  'hard-deepestLeavesSum': ['down', 'acc'], 'hard-maxPathSum': ['up', 'down'],
  'avl-isAVL': ['up2', 'down'], 'avl-minNodes': ['up'], 'heap-countLess': ['heap', 'bst-prune'], 'heap-kthSmallest': ['heap', 'adt-temp'],
  'rank-rank': ['bst-path', 'meta'], 'rank-select': ['bst-path', 'meta'], 'rank-rebuild': ['bst-sorted', 'meta'], 'rank-removeMove': ['shape', 'meta'], 'rank-insert': ['shape', 'meta'], 'oset-functor': ['functor', 'bst-path'],
};
function patternsFor(q) {
  const id = q.id.replace(/^bug-/, '');
  const base = (typeof BANK !== 'undefined' && BANK.find(x => x.id === id)) || q;
  return (QPAT[id] || FAMPAT[base.fam] || []).filter(p => PATTERNS[p]);
}
// functions that are already implemented in the editable files (their body has no TODO): the ones you may call
const GIVEN_NOISE = /^(print\w*|build|construct\w*|insertPlain|checkMeta|findNode|setRaw|rotateAt|treeHeight|operator<<)$/;
function givenFns(q) {
  const out = [];
  for (const f of q.files || []) {
    if (f.locked || !f.starter) continue;
    const src = f.starter;
    const re = /^[\w:<>,\s\*&]*?\b(\w+)(?:<[^>()]*>)?::(~?\w+)\s*\(([^)]*)\)\s*(const)?[^;{]*\{/gm;
    let m;
    while ((m = re.exec(src))) {
      let d = 1, k = re.lastIndex;
      while (k < src.length && d > 0) { if (src[k] === '{') d++; else if (src[k] === '}') d--; k++; }
      const body = src.slice(re.lastIndex, k);
      const name = m[2];
      if (/TODO/.test(body) || name === m[1] || name.startsWith('~') || GIVEN_NOISE.test(name)) continue;
      const sig = `${name}(${m[3].replace(/\s+/g, ' ').trim()})${m[4] ? ' const' : ''}`;
      if (!out.includes(sig)) out.push(sig);
    }
  }
  return out;
}

// ---------- the playbook (modal) ----------
const escT = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TACTICS_GENERAL = `
<h4>Before you type: 5 steps, about 3 minutes</h4>
<ol class="gsteps">
  <li><b>Read the signature like a contract.</b> <code>const</code> → you only read. <code>Node *&amp;</code> in the helper → you will change a link. <code>int &amp;</code> → a value shared by all calls. Returns <code>bool</code> → you can stop early. Is there a helper declared? Its parameters tell you what goes DOWN.</li>
  <li><b>Write 2–3 tiny inputs and their answers by hand</b> — empty, one element, the example in the description. If you cannot write the expected output, you do not understand the question yet.</li>
  <li><b>Name the pattern</b> (catalogue below). It gives you the skeleton: loop or recursion, what is a parameter, what is returned, which pointers you need.</li>
  <li><b>Base case / loop end first.</b> Recursion: what is the answer for NULL (or for a leaf)? Loop: "when the loop ends, p points to ___". Then the general step, <i>trusting</i> that the recursive call already works.</li>
  <li><b>Trace your tiny inputs on paper, then compile.</b> Check: empty guard, first/last element, every <code>new</code> has a <code>delete</code> path, every coupled pointer (prev/next, head/tail, size) is updated.</li>
</ol>
<h4>Call another function, or write it yourself?</h4>
<table class="ttab">
<tr><th>Call it when…</th><th>Do NOT call it when…</th></tr>
<tr><td>it is <b>already implemented</b> in the file (the 📚 "What you can call" box lists them) and does <b>exactly</b> the sub-task: <code>destroy(r)</code> to delete a subtree, <code>getMax/getMin</code> in an isBST check</td><td>it is O(n) and you call it <b>at every node or inside a loop</b>: height() inside isBalanced, size()/get(i) of a list inside a loop, getMax at every node → O(n²)</td></tr>
<tr><td>the interface is <b>restricted</b> ("use only push/pop/top/isEmpty") — then you must build on it</td><td>it <b>changes state</b> you still need: pop/deleteMin just to look (unless you restore)</td></tr>
<tr><td>the public function's parameters are <b>not enough</b> for recursion → write a helper with the missing ones (node, depth, range, path, counter)</td><td>it is <b>non-const</b> and you are in a const function (compile error)</td></tr>
<tr><td>the same sub-task appears <b>twice</b> (write it once)</td><td>it does <b>almost</b> the job: BST remove inside a loop for "remove a range" = repeated searches; contains() + remove() = two walks</td></tr>
<tr><td>it keeps an <b>invariant</b> for you: a class's own insert/push keeps size/tail correct</td><td>the question <b>forbids</b> it: no extra structures, must be recursive, no new</td></tr>
</table>
<p class="muted">Rule of thumb: count the cost. If the helper is O(1) or O(log n), call it freely. If it is O(n), you may call it a constant number of times — never once per element.</p>
<h4>Under time pressure</h4>
<ul>
  <li>Read all questions first (2 min). Start with the one whose tiny input you can trace fastest.</li>
  <li>Get a <b>compiling skeleton</b> with base cases and Evaluate early: grading is per test, so a partial solution already earns points.</li>
  <li>Stuck for 10 minutes → write down where you are (a comment), move on, come back.</li>
  <li>When a test fails: read the first differing line, then trace <b>that</b> input — do not rewrite the whole function.</li>
</ul>`;
const TACTICS_TRAPS = `
<h4>Your own repeat mistakes</h4>
<ul>
  <li><code>root</code> instead of <code>r</code> inside the recursive helper (infinite recursion on any tree with 2 levels).</li>
  <li>The recursive call's return value is thrown away (<code>f(r->left);</code> instead of using / returning it).</li>
  <li><code>n++</code> or <code>(*n)++</code> passed to an <code>int&amp;</code>; <code>return expr;</code> in a void function.</li>
  <li><code>.</code> vs <code>-&gt;</code> on pointers; a missing <code>*</code> in a pointer declaration; <code>template &lt;class T&gt;</code> above member definitions.</li>
  <li>The loop postcondition: <code>p-&gt;next != NULL</code> vs <code>p != NULL</code> — say where p is when the loop ends.</li>
  <li>Dummy head/tail lists: empty is <code>head-&gt;next == tail</code>, the first real node is <code>head-&gt;next</code>.</li>
  <li>Missing empty / not-found guard; one side of a coupled pointer pair not updated.</li>
</ul>`;
function tacticsHTML(lab, focus) {
  const cards = Object.entries(PATTERNS).filter(([, p]) => p.lab === lab).map(([id, p]) => {
    const ex = (typeof BANK !== 'undefined' ? BANK : []).filter(q => !/^bug-/.test(q.id) && patternsFor(q).includes(id) && (q.lab || 1) === lab).slice(0, 6);
    return `<details class="tcard" id="tp-${id}"${focus === id ? ' open' : ''}><summary><b>${escT(p.name)}</b> <span class="muted">— ${escT(p.see)}</span></summary>
      <p>${escT(p.shape)}</p>
      <div><b>Signature:</b> <code>${escT(p.sig)}</code></div>
      <div><b>Trace first:</b> ${p.trace.map(escT).join(' · ')}</div>
      <div><b>Traps:</b><ul>${p.traps.map(t => `<li>${escT(t)}</li>`).join('')}</ul></div>
      ${ex.length ? `<div class="muted">Practice: ${ex.map(q => `<button class="lnk" type="button" data-mq="${q.id}">${escT(q.title)}</button>`).join(' · ')}</div>` : ''}</details>`;
  }).join('');
  return `<div class="guide tactics">${TACTICS_GENERAL}<h4>Pattern catalogue — Lab ${lab}</h4><p class="muted">Recognise the pattern from the question text ("when you see…"), and you have the skeleton.</p>${cards}${TACTICS_TRAPS}</div>`;
}


// ================= hashing + graphs: one project in three layers =================
FAM('proj-warm', 'Hashing + graphs: one project, three layers', 'app', "One project, three layers: HashTable (linear probing) → Graph (names → ids through the hash table) → MetroMap / CoursePlan. Every question has three parts, weighted 30 / 30 / 40. New topic? Open Learn first.");
FAM('proj-extra', 'Extra: the other way to hash', 'app', "Separate chaining: every bucket is a list of (key, value) pairs. A standalone table, not part of the Graph project; same three-part grading.");
Q({"id":"proj-hash1","fam":"proj-warm","lab":3,"type":"app","support":"none","stepLimit":400000,"maxTrace":6000,"title":"W1 · Linear probing: put → findSlot → remove","target":["put","findSlot","remove"],"desc":"<p><a href=\"#\" data-learn=\"h:0\">📘 Learn → Hashing</a> if the words below are new.</p><p>In <code>HashTable.h</code> everything is given except three functions. The table is a <code>vector&lt;HashEntry&gt;</code>; each slot has a <code>key</code>, a <code>value</code> and a <code>state</code>: <code>EMPTY</code> (never used), <code>ACTIVE</code> (holds a key), <code>DELETED</code> (held a key that was removed). <code>home(key)</code> = <code>hashOf(key) % capacity</code> is where the key would like to sit. <i>The parts build on each other: do them in order.</i></p><p><b>Part A</b> <code>bool put(const K &amp;key, const V &amp;value)</code>: (first line: if <code>findSlot(key)</code> finds the key, overwrite its value and return false — this starts working in Part B.) Call <code>rehash()</code> first when <code>2 * (used + 1) &gt; capacity</code>. Then walk from <code>home(key)</code> with <code>i = (i + 1) % m</code> to the first slot that is <b>not ACTIVE</b> (EMPTY or DELETED); store key and value, make it ACTIVE, <code>count++</code>; <code>used++</code> only if that slot was EMPTY. Return true.</p><p><b>Part B</b> <code>int findSlot(const K &amp;key) const</code>: start at <code>home(key)</code>, same steps. Return i when the slot is ACTIVE with that key. Return −1 at an <b>EMPTY</b> slot (the key cannot be further). A <b>DELETED</b> slot does NOT stop the search. Look at most m slots. (<code>contains</code>, <code>get</code> and the update case of <code>put</code> use it.)</p><p><b>Part C</b> <code>bool remove(const K &amp;key)</code>: find the slot; if missing return false. Otherwise mark it <b>DELETED</b> (never EMPTY — that would cut the probe chain of later keys), <code>count--</code>, return true.</p>","hints":["A: int i = home(key); while (table[i].state == ACTIVE) i = (i + 1) % table.size(); then fill slot i.\nB: int m = table.size(), i = home(key); loop at most m times: EMPTY → return -1; ACTIVE and key == key → return i; else i = (i + 1) % m.\nC: findSlot, then state = DELETED.","A skeleton:\nint at = findSlot(key);\nif (at != -1) { table[at].value = value; return false; }\nif (2 * (used + 1) > (int)table.size()) rehash();\nint i = home(key);\nwhile (table[i].state == ACTIVE) i = (i + 1) % table.size();\nif (table[i].state == EMPTY) used++;\n// key, value, state = ACTIVE, count++, return true","B: for (int p = 0; p < m; p++) { if (table[i].state == EMPTY) return -1; if (table[i].state == ACTIVE && table[i].key == key) return i; i = (i + 1) % m; } return -1;\nC: int at = findSlot(key); if (at == -1) return false; table[at].state = DELETED; count--; return true;"],"tests":[{"name":"A: collisions go to the next slot","code":"    HashTable<int, string> t(11);\n    t.put(4, \"a\"); t.put(15, \"b\"); t.put(26, \"c\"); t.put(5, \"d\");\n    t.print();\n    cout << t.size() << endl;\n","tip":"Collisions: walk from home(key) with i = (i + 1) % m to the first slot that is not ACTIVE, and store the key there; size() is count."},{"name":"A: wrap around at the end","code":"    HashTable<int, string> t(7);\n    t.put(6, \"x\"); t.put(13, \"y\"); t.put(20, \"z\");\n    t.print();\n","tip":"Wrap-around: after the last slot the walk goes on at slot 0. Step with i = (i + 1) % m, never i + 1 alone."},{"name":"A: rehash when half full","code":"    HashTable<int, int> t(5);\n    for (int i = 0; i < 6; i++) t.put(i * 5, i);\n    cout << t.capacity() << \" \" << t.size() << endl;\n    t.print();\n","tip":"Rehash first: put calls rehash() when 2 * (used + 1) > capacity, BEFORE it looks for a slot. used grows only when an EMPTY slot is filled."},{"name":"A: string keys","code":"    HashTable<string, int> t;\n    t.put(\"ankara\", 6); t.put(\"izmir\", 35); t.put(\"bursa\", 16); t.put(\"adana\", 1);\n    printVec(t.keys());\n    cout << t.size() << \" \" << t.capacity() << endl;\n    t.put(\"konya\", 42); t.put(\"mersin\", 33);\n    printVec(t.keys());\n    cout << t.size() << \" \" << t.capacity() << endl;\n","tip":"String keys: the same put, with hashOf(string). If the keys come out in another order, the probe walk or the rehash moment is off."},{"name":"B: contains","code":"    HashTable<int, string> t(11);\n    t.put(10, \"a\"); t.put(21, \"b\"); t.put(32, \"c\");\n    cout << t.contains(10) << t.contains(21) << t.contains(32) << t.contains(43) << t.contains(0) << endl;\n","tip":"contains = findSlot(key) != -1. findSlot walks from home(key) with % m, returns i at an ACTIVE slot with that key, -1 at an EMPTY slot, and looks at most m slots (keys here wrap past the end)."},{"name":"B: get follows the probe chain","code":"    HashTable<int, int> t(11);\n    int k[] = { 9, 20, 31, 42 };\n    for (int i = 0; i < 4; i++) t.put(k[i], i * 10);\n    cout << t.get(31) << \" \" << t.get(42) << endl;\n    try { cout << t.get(53) << endl; } catch (NoSuchItemException &) { cout << \"NoSuchItemException\" << endl; }\n    cout << t.put(20, 99) << \" \" << t.get(20) << \" \" << t.size() << endl;\n","tip":"get follows the same walk as findSlot and throws NoSuchItemException when the key is not there. put on an existing key overwrites the value, returns false and does not change size()."},{"name":"B: same key = update","code":"    HashTable<string, int> t;\n    cout << t.put(\"x\", 1) << t.put(\"y\", 2) << t.put(\"x\", 9) << \" \" << t.size() << \" \" << t.get(\"x\") << endl;\n    cout << t.put(\"y\", 5) << \" \" << t.size() << \" \" << t.get(\"y\") << endl;\n","tip":"Same key = update: the first line of put is findSlot(key); if it finds the key, overwrite the value and return false (no count++, no second copy)."},{"name":"B: strings","code":"    HashTable<string, int> t;\n    t.put(\"ankara\", 6); t.put(\"izmir\", 35); t.put(\"bursa\", 16);\n    cout << t.get(\"izmir\") << \" \" << t.contains(\"adana\") << endl;\n    cout << t.put(\"bursa\", 61) << \" \" << t.get(\"bursa\") << \" \" << t.size() << endl;\n","tip":"Strings: put on an existing key returns false, keeps size() and changes the value."},{"name":"C: remove marks DELETED","code":"    HashTable<int, int> t(7);\n    t.put(3, 1); t.put(10, 2); t.put(17, 3);\n    cout << t.remove(3) << t.remove(3) << t.remove(99) << \" \" << t.size() << endl;\n    t.print();\n    t.remove(10);\n    t.put(5, 5);\n    cout << t.capacity() << \" \" << t.size() << endl;\n","tip":"remove: findSlot the key; if found mark the slot DELETED (not EMPTY), count--, return true; otherwise return false. A DELETED slot still counts in used, so it can trigger the next rehash."},{"name":"C: search goes past a DELETED slot","code":"    HashTable<int, int> t(11);\n    t.put(1, 1); t.put(12, 2); t.put(23, 3);\n    t.remove(12);\n    cout << t.contains(23) << t.contains(12) << \" \" << t.get(23) << endl;\n    t.put(34, 4);\n    t.print();\n","tip":"A DELETED slot does NOT stop a search: findSlot must walk past it (only EMPTY stops). Removing a key in the middle of a probe chain must not hide the keys behind it."},{"name":"C: insert reuses a DELETED slot","code":"    HashTable<int, int> t(11);\n    t.put(10, 10); t.put(21, 21); t.put(32, 32);\n    t.remove(21);\n    cout << t.contains(32) << \" \" << t.size() << endl;\n    t.put(43, 43);\n    t.print();\n    for (int r = 0; r < 4; r++) { t.remove(43); t.put(43, r); }\n    cout << t.size() << \" \" << t.capacity() << endl;\n","tip":"put may reuse the first slot that is not ACTIVE, also a DELETED one (then used stays the same). Keys here wrap from the last slot to slot 0."},{"name":"C: remove everything, then reuse","code":"    HashTable<string, int> t;\n    string w[] = { \"a\", \"b\", \"c\", \"d\" };\n    for (int i = 0; i < 4; i++) t.put(w[i], i);\n    for (int i = 0; i < 4; i++) t.remove(w[i]);\n    cout << t.size() << endl;\n    t.put(\"c\", 7);\n    cout << t.get(\"c\") << \" \" << t.size() << endl;\n    t.remove(\"c\"); t.put(\"c\", 8);\n    printVec(t.keys());\n    t.put(\"e\", 1); t.put(\"f\", 2); t.put(\"g\", 3);\n    cout << t.capacity() << \" \" << t.size() << endl;\n","tip":"After removing everything the table still has DELETED slots: count goes back to 0, used does not, and new keys may land in DELETED slots."}],"parts":[{"t":"Part A — put (insert)","w":30,"tests":[0,1,2,3]},{"t":"Part B — findSlot (search) + update","w":30,"tests":[4,5,6,7]},{"t":"Part C — remove (lazy deletion)","w":40,"tests":[8,9,10,11]}],"files":[{"name":"HashTable.h","starter":"#ifndef HASH_TABLE_H\n#define HASH_TABLE_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n\n#include \"NoSuchItemException.h\"\n\n// Open addressing with LINEAR probing and lazy deletion.\nenum EntryState { EMPTY, ACTIVE, DELETED };\n\ntemplate <class K, class V>\nstruct HashEntry {\n    K key;\n    V value;\n    EntryState state;\n\n    HashEntry() : key(), value(), state(EMPTY) {}\n};\n\n// hash of a key, BEFORE \"% capacity\"\ninline unsigned int hashOf(int key) {\n    return key < 0 ? (unsigned int)(-key) : (unsigned int)key;\n}\n\ninline unsigned int hashOf(const std::string &key) {\n    unsigned int h = 0;\n    for (size_t i = 0; i < key.length(); i++)\n        h = 37 * h + key[i];\n    return h;\n}\n\ntemplate <class K, class V>\nclass HashTable {\npublic:\n    HashTable(int capacity = 11);\n\n    bool put(const K &key, const V &value);   // insert, or update the value; true if the key is new\n    bool contains(const K &key) const;\n    V &get(const K &key);                     // NoSuchItemException if missing\n    const V &get(const K &key) const;\n    bool remove(const K &key);                // lazy: the slot becomes DELETED\n\n    int size() const;                         // number of ACTIVE entries\n    int capacity() const;\n    std::vector<K> keys() const;              // keys in slot order (index 0, 1, 2, ...)\n    void print() const;                       // one line per slot\n\nprivate:\n    std::vector<HashEntry<K, V> > table;\n    int count;                                // ACTIVE slots\n    int used;                                 // ACTIVE + DELETED slots (they both lengthen probes)\n\n    int home(const K &key) const;             // hashOf(key) % capacity\n    int findSlot(const K &key) const;         // slot holding key, or -1\n    void rehash();                            // capacity -> nextPrime(2 * capacity), re-insert ACTIVE entries\n    static bool isPrime(int n);\n    static int nextPrime(int n);\n};\n\ntemplate <class K, class V>\nHashTable<K, V>::HashTable(int capacity) {\n    table.resize(nextPrime(capacity < 2 ? 2 : capacity));\n    count = 0;\n    used = 0;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::home(const K &key) const {\n    return (int)(hashOf(key) % (unsigned int)table.size());\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::findSlot(const K &key) const {\n    /* TODO Part B: walk from home(key) with linear probing; -1 if the key is not there */\n    return -1;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::put(const K &key, const V &value) {\n    /* TODO Part A: insert (and, once findSlot works, update) */\n    return false;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::contains(const K &key) const {\n    return findSlot(key) != -1;\n}\n\ntemplate <class K, class V>\nV &HashTable<K, V>::get(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nconst V &HashTable<K, V>::get(const K &key) const {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::remove(const K &key) {\n    /* TODO Part C */\n    return false;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::size() const {\n    return count;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::capacity() const {\n    return (int)table.size();\n}\n\ntemplate <class K, class V>\nstd::vector<K> HashTable<K, V>::keys() const {\n    std::vector<K> out;\n    for (size_t i = 0; i < table.size(); i++)\n        if (table[i].state == ACTIVE) out.push_back(table[i].key);\n    return out;\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::print() const {\n    for (size_t i = 0; i < table.size(); i++) {\n        std::cout << \"[\" << i << \"] \";\n        if (table[i].state == ACTIVE) std::cout << table[i].key << \":\" << table[i].value;\n        else if (table[i].state == DELETED) std::cout << \"X\";\n        else std::cout << \"-\";\n        std::cout << std::endl;\n    }\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::rehash() {\n    std::vector<HashEntry<K, V> > old = table;\n    table.clear();\n    table.resize(nextPrime(2 * (int)old.size()));\n    count = 0;\n    used = 0;\n    for (size_t i = 0; i < old.size(); i++)\n        if (old[i].state == ACTIVE) put(old[i].key, old[i].value);  // re-insert: every home slot changes\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::isPrime(int n) {\n    if (n < 2) return false;\n    for (int d = 2; d * d <= n; d++)\n        if (n % d == 0) return false;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::nextPrime(int n) {\n    while (!isPrime(n)) n++;\n    return n;\n}\n\n#endif // HASH_TABLE_H\n","solution":"#ifndef HASH_TABLE_H\n#define HASH_TABLE_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n\n#include \"NoSuchItemException.h\"\n\n// Open addressing with LINEAR probing and lazy deletion.\nenum EntryState { EMPTY, ACTIVE, DELETED };\n\ntemplate <class K, class V>\nstruct HashEntry {\n    K key;\n    V value;\n    EntryState state;\n\n    HashEntry() : key(), value(), state(EMPTY) {}\n};\n\n// hash of a key, BEFORE \"% capacity\"\ninline unsigned int hashOf(int key) {\n    return key < 0 ? (unsigned int)(-key) : (unsigned int)key;\n}\n\ninline unsigned int hashOf(const std::string &key) {\n    unsigned int h = 0;\n    for (size_t i = 0; i < key.length(); i++)\n        h = 37 * h + key[i];\n    return h;\n}\n\ntemplate <class K, class V>\nclass HashTable {\npublic:\n    HashTable(int capacity = 11);\n\n    bool put(const K &key, const V &value);   // insert, or update the value; true if the key is new\n    bool contains(const K &key) const;\n    V &get(const K &key);                     // NoSuchItemException if missing\n    const V &get(const K &key) const;\n    bool remove(const K &key);                // lazy: the slot becomes DELETED\n\n    int size() const;                         // number of ACTIVE entries\n    int capacity() const;\n    std::vector<K> keys() const;              // keys in slot order (index 0, 1, 2, ...)\n    void print() const;                       // one line per slot\n\nprivate:\n    std::vector<HashEntry<K, V> > table;\n    int count;                                // ACTIVE slots\n    int used;                                 // ACTIVE + DELETED slots (they both lengthen probes)\n\n    int home(const K &key) const;             // hashOf(key) % capacity\n    int findSlot(const K &key) const;         // slot holding key, or -1\n    void rehash();                            // capacity -> nextPrime(2 * capacity), re-insert ACTIVE entries\n    static bool isPrime(int n);\n    static int nextPrime(int n);\n};\n\ntemplate <class K, class V>\nHashTable<K, V>::HashTable(int capacity) {\n    table.resize(nextPrime(capacity < 2 ? 2 : capacity));\n    count = 0;\n    used = 0;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::home(const K &key) const {\n    return (int)(hashOf(key) % (unsigned int)table.size());\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::findSlot(const K &key) const {\n    int m = (int)table.size();\n    int i = home(key);\n    for (int probes = 0; probes < m; probes++) {\n        if (table[i].state == EMPTY) return -1;                       // an EMPTY slot ends the search\n        if (table[i].state == ACTIVE && table[i].key == key) return i; // DELETED: keep going\n        i = (i + 1) % m;\n    }\n    return -1;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::put(const K &key, const V &value) {\n    int at = findSlot(key);\n    if (at != -1) {\n        table[at].value = value;\n        return false;\n    }\n    if (2 * (used + 1) > (int)table.size()) rehash();               // keep load (with DELETED) <= 0.5\n    int m = (int)table.size();\n    int i = home(key);\n    while (table[i].state == ACTIVE) i = (i + 1) % m;               // first EMPTY or DELETED slot\n    if (table[i].state == EMPTY) used++;\n    table[i].key = key;\n    table[i].value = value;\n    table[i].state = ACTIVE;\n    count++;\n    return true;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::contains(const K &key) const {\n    return findSlot(key) != -1;\n}\n\ntemplate <class K, class V>\nV &HashTable<K, V>::get(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nconst V &HashTable<K, V>::get(const K &key) const {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::remove(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) return false;\n    table[at].state = DELETED;\n    count--;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::size() const {\n    return count;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::capacity() const {\n    return (int)table.size();\n}\n\ntemplate <class K, class V>\nstd::vector<K> HashTable<K, V>::keys() const {\n    std::vector<K> out;\n    for (size_t i = 0; i < table.size(); i++)\n        if (table[i].state == ACTIVE) out.push_back(table[i].key);\n    return out;\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::print() const {\n    for (size_t i = 0; i < table.size(); i++) {\n        std::cout << \"[\" << i << \"] \";\n        if (table[i].state == ACTIVE) std::cout << table[i].key << \":\" << table[i].value;\n        else if (table[i].state == DELETED) std::cout << \"X\";\n        else std::cout << \"-\";\n        std::cout << std::endl;\n    }\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::rehash() {\n    std::vector<HashEntry<K, V> > old = table;\n    table.clear();\n    table.resize(nextPrime(2 * (int)old.size()));\n    count = 0;\n    used = 0;\n    for (size_t i = 0; i < old.size(); i++)\n        if (old[i].state == ACTIVE) put(old[i].key, old[i].value);  // re-insert: every home slot changes\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::isPrime(int n) {\n    if (n < 2) return false;\n    for (int d = 2; d * d <= n; d++)\n        if (n % d == 0) return false;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::nextPrime(int n) {\n    while (!isPrime(n)) n++;\n    return n;\n}\n\n#endif // HASH_TABLE_H\n"},{"name":"Graph.h","locked":true,"src":"#ifndef GRAPH_H\n#define GRAPH_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n#include <queue>\n#include <stack>\n#include <climits>\n\n#include \"HashTable.h\"\n#include \"NoSuchItemException.h\"\n\nstruct Edge {\n    int to;        // id of the other end\n    int weight;\n\n    Edge(int t, int w) : to(t), weight(w) {}\n};\n\n// Vertices have names; inside the graph each vertex is an id 0, 1, 2, ... (the order they were added).\nclass Graph {\npublic:\n    Graph(bool directed = false);\n\n    int addVertex(const std::string &name);                              // new id, or the existing id\n    void addEdge(const std::string &from, const std::string &to, int weight);   // adds missing vertices;\n                                                                         // undirected: stored in both lists\n    bool hasVertex(const std::string &name) const;\n    int idOf(const std::string &name) const;                             // NoSuchItemException if missing\n    const std::string &nameOf(int id) const;\n    int vertexCount() const;\n    int edgeCount() const;                                               // an undirected edge counts once\n    bool isDirected() const;\n    const std::vector<Edge> &neighbors(int id) const;                    // out-edges of id, in insertion order\n    int weightOf(const std::string &from, const std::string &to) const;  // -1 if there is no such edge\n    std::vector<std::string> bfsOrder(const std::string &start) const;  // names in BFS order from start\n    void print() const;\n\nprivate:\n    bool directed;\n    HashTable<std::string, int> ids;          // name -> id\n    std::vector<std::string> names;           // id -> name\n    std::vector<std::vector<Edge> > adj;      // id -> out-edges\n    int numEdges;\n};\n\n#endif // GRAPH_H\n"},{"name":"Graph.cpp","locked":true,"src":"#include \"Graph.h\"\n\nGraph::Graph(bool directed) {\n    this->directed = directed;\n    numEdges = 0;\n}\n\nint Graph::addVertex(const std::string &name) {\n    if (ids.contains(name)) return ids.get(name);\n    int id = (int)names.size();\n    ids.put(name, id);\n    names.push_back(name);\n    adj.push_back(std::vector<Edge>());\n    return id;\n}\n\nvoid Graph::addEdge(const std::string &from, const std::string &to, int weight) {\n    int u = addVertex(from);\n    int v = addVertex(to);\n    adj[u].push_back(Edge(v, weight));\n    if (!directed && u != v) adj[v].push_back(Edge(u, weight));\n    numEdges++;\n}\n\nbool Graph::hasVertex(const std::string &name) const {\n    return ids.contains(name);\n}\n\nint Graph::idOf(const std::string &name) const {\n    return ids.get(name);\n}\n\nconst std::string &Graph::nameOf(int id) const {\n    return names[id];\n}\n\nint Graph::vertexCount() const {\n    return (int)names.size();\n}\n\nint Graph::edgeCount() const {\n    return numEdges;\n}\n\nbool Graph::isDirected() const {\n    return directed;\n}\n\nconst std::vector<Edge> &Graph::neighbors(int id) const {\n    return adj[id];\n}\n\nint Graph::weightOf(const std::string &from, const std::string &to) const {\n    if (!hasVertex(from) || !hasVertex(to)) return -1;\n    int u = idOf(from), v = idOf(to);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (adj[u][i].to == v) return adj[u][i].weight;\n    return -1;\n}\n\nstd::vector<std::string> Graph::bfsOrder(const std::string &start) const {\n    std::vector<std::string> order;\n    int s = idOf(start);\n    std::vector<bool> seen(names.size(), false);\n    std::queue<int> q;\n    q.push(s);\n    seen[s] = true;\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        order.push_back(names[u]);\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (!seen[v]) {\n                seen[v] = true;\n                q.push(v);\n            }\n        }\n    }\n    return order;\n}\n\nvoid Graph::print() const {\n    for (size_t u = 0; u < names.size(); u++) {\n        std::cout << names[u] << \":\";\n        for (size_t i = 0; i < adj[u].size(); i++)\n            std::cout << \" \" << names[adj[u][i].to] << \"(\" << adj[u][i].weight << \")\";\n        std::cout << std::endl;\n    }\n}\n"},{"name":"MetroMap.h","locked":true,"src":"#ifndef METRO_MAP_H\n#define METRO_MAP_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// A metro network: stations joined by two-way connections; the weight is the travel time in minutes.\nclass MetroMap {\npublic:\n    MetroMap();\n\n    void addConnection(const std::string &a, const std::string &b, int minutes);\n    bool hasStation(const std::string &name) const;\n    int stationCount() const;\n    void print() const;\n\nprivate:\n    Graph net;    // undirected\n};\n\n#endif // METRO_MAP_H\n"},{"name":"MetroMap.cpp","locked":true,"src":"#include \"MetroMap.h\"\n\nMetroMap::MetroMap() : net(false) {\n}\n\nvoid MetroMap::addConnection(const std::string &a, const std::string &b, int minutes) {\n    net.addEdge(a, b, minutes);\n}\n\nbool MetroMap::hasStation(const std::string &name) const {\n    return net.hasVertex(name);\n}\n\nint MetroMap::stationCount() const {\n    return net.vertexCount();\n}\n\nvoid MetroMap::print() const {\n    net.print();\n}\n"},{"name":"CoursePlan.h","locked":true,"src":"#ifndef COURSE_PLAN_H\n#define COURSE_PLAN_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// Course prerequisites: an edge  pre -> course  means \"pre must be taken before course\".\nclass CoursePlan {\npublic:\n    CoursePlan();\n\n    void addCourse(const std::string &course);\n    void addPrerequisite(const std::string &pre, const std::string &course);\n    bool hasCourse(const std::string &course) const;\n    int courseCount() const;\n    void print() const;\n\nprivate:\n    Graph deps;   // directed\n};\n\n#endif // COURSE_PLAN_H\n"},{"name":"CoursePlan.cpp","locked":true,"src":"#include \"CoursePlan.h\"\n\nCoursePlan::CoursePlan() : deps(true) {\n}\n\nvoid CoursePlan::addCourse(const std::string &course) {\n    deps.addVertex(course);\n}\n\nvoid CoursePlan::addPrerequisite(const std::string &pre, const std::string &course) {\n    deps.addEdge(pre, course, 1);\n}\n\nbool CoursePlan::hasCourse(const std::string &course) const {\n    return deps.hasVertex(course);\n}\n\nint CoursePlan::courseCount() const {\n    return deps.vertexCount();\n}\n\nvoid CoursePlan::print() const {\n    deps.print();\n}\n"},{"name":"NoSuchItemException.h","locked":true,"src":"#ifndef NO_SUCH_ITEM_EXCEPTION_H\n#define NO_SUCH_ITEM_EXCEPTION_H\n\n#include <exception>\n\nclass NoSuchItemException : public std::exception {\npublic:\n    const char *what() const throw() { return \"No such item\"; }\n};\n\n#endif\n"},{"name":"proj_test.h","locked":true,"src":"#ifndef PROJ_TEST_H\n#define PROJ_TEST_H\n// Used by the tests (read-only).\n#include <iostream>\n#include <vector>\n#include <string>\n#include \"HashTable.h\"\n#include \"Graph.h\"\n#include \"MetroMap.h\"\n#include \"CoursePlan.h\"\nusing namespace std;\n\ntemplate <class X>\nvoid printVec(const vector<X> &v) {\n    cout << \"[\";\n    for (size_t i = 0; i < v.size(); i++) cout << (i ? \" \" : \"\") << v[i];\n    cout << \"]\" << endl;\n}\n\n// A small piece of the Ankara rail network (minutes between neighbouring stations).\nMetroMap ankara() {\n    MetroMap m;\n    m.addConnection(\"Kizilay\", \"Sihhiye\", 2);      // M1\n    m.addConnection(\"Sihhiye\", \"Ulus\", 3);\n    m.addConnection(\"Ulus\", \"Akkopru\", 4);\n    m.addConnection(\"Akkopru\", \"Batikent\", 6);\n    m.addConnection(\"Kizilay\", \"Necatibey\", 2);    // M2\n    m.addConnection(\"Necatibey\", \"Bilkent\", 7);\n    m.addConnection(\"Bilkent\", \"Koru\", 5);\n    m.addConnection(\"Asti\", \"Emek\", 3);            // Ankaray\n    m.addConnection(\"Emek\", \"Besevler\", 4);\n    m.addConnection(\"Besevler\", \"Maltepe\", 3);\n    m.addConnection(\"Maltepe\", \"Kizilay\", 3);\n    m.addConnection(\"Kizilay\", \"Kolej\", 2);\n    m.addConnection(\"Kolej\", \"Dikimevi\", 4);\n    m.addConnection(\"Besevler\", \"Sihhiye\", 5);     // a walking link: makes a cycle\n    return m;\n}\n\n// Prerequisites: pre -> course.\nCoursePlan samplePlan() {\n    CoursePlan c;\n    c.addPrerequisite(\"PROG101\", \"PROG102\");\n    c.addPrerequisite(\"PROG102\", \"DATA201\");\n    c.addPrerequisite(\"CALC101\", \"DISC202\");\n    c.addPrerequisite(\"DATA201\", \"ALGO301\");\n    c.addPrerequisite(\"DISC202\", \"ALGO301\");\n    c.addPrerequisite(\"DATA201\", \"DBMS351\");\n    c.addPrerequisite(\"ALGO301\", \"GRAF477\");\n    c.addCourse(\"PHYS105\");\n    return c;\n}\n#endif\n"}],"myTest":"#include \"proj_test.h\"\n\nint main()\n{\n    HashTable<int, string> t(7);\n    t.put(3, \"c\"); t.put(10, \"j\");\n    t.print();\n    return 0;\n}\n"});
Q({"id":"proj-hash2","fam":"proj-warm","lab":3,"type":"app","support":"none","stepLimit":400000,"maxTrace":6000,"title":"W2 · Grow the table: nextPrime → rehash → load factor","target":["isPrime","nextPrime","rehash","loadFactor","countDeleted"],"desc":"<p>Table sizes are <b>prime</b> (keys spread better with % prime). When the table gets half full, <code>put</code> calls <code>rehash()</code>. <i>Later parts may use earlier ones: do them in order.</i></p><p><b>Part A</b> <code>static bool isPrime(int n)</code> (n &lt; 2 is not prime; try divisors d with d·d ≤ n) and <code>static int nextPrime(int n)</code>: the smallest prime ≥ n.</p><p><b>Part B</b> <code>void rehash()</code>: keep a copy of the old vector, make the table <code>nextPrime(2 * oldCapacity)</code> slots, all EMPTY, set count = used = 0, then <b>re-insert</b> every ACTIVE entry with <code>put</code>. Do NOT copy slot i to slot i: every home slot changes when the capacity changes. DELETED entries are dropped.</p><p><b>Part C</b> <code>double loadFactor() const</code> = ACTIVE entries / capacity, and <code>int countDeleted() const</code> = number of DELETED slots.</p>","hints":["A: a for loop d = 2, 3, … while d * d <= n; nextPrime: while (!isPrime(n)) n++.\nB: std::vector<HashEntry<K, V> > old = table; then table.clear(); table.resize(...).","B skeleton:\nstd::vector<HashEntry<K, V> > old = table;\ntable.clear();\ntable.resize(nextPrime(2 * (int)old.size()));\ncount = 0; used = 0;\nfor (each slot i of old) if (ACTIVE) put(...);","A: if (n < 2) return false; for (int d = 2; d * d <= n; d++) if (n % d == 0) return false; return true;\nB: for (size_t i = 0; i < old.size(); i++) if (old[i].state == ACTIVE) put(old[i].key, old[i].value);\nC: return (double)count / table.size();"],"tests":[{"name":"A: a new table has a prime capacity","code":"    HashTable<int, int> a(10), b(13), c(1), d(24);\n    cout << a.capacity() << \" \" << b.capacity() << \" \" << c.capacity() << \" \" << d.capacity() << endl;\n","tip":"Capacity = nextPrime(requested): the smallest prime ≥ n. isPrime: n < 2 is not prime, try divisors d while d * d <= n."},{"name":"A: default capacity","code":"    HashTable<string, int> t;\n    HashTable<int, int> u(12);\n    cout << t.capacity() << \" \" << u.capacity() << endl;\n","tip":"The default capacity also goes through nextPrime."},{"name":"A: 90 and 100","code":"    HashTable<int, int> a(90), b(100), c(120);\n    cout << a.capacity() << \" \" << b.capacity() << \" \" << c.capacity() << endl;\n","tip":"nextPrime(n) returns n itself when n is prime, otherwise the next prime above it (check d * d <= n, so squares like 121 are not prime)."},{"name":"A: a prime stays","code":"    HashTable<int, int> a(2), b(97), c(98), d(48);\n    cout << a.capacity() << \" \" << b.capacity() << \" \" << c.capacity() << \" \" << d.capacity() << endl;\n","tip":"A prime stays: nextPrime(97) is 97. 2 is the smallest prime; even numbers other than 2 are not prime."},{"name":"B: grows and keeps every key","code":"    HashTable<int, int> t(5);\n    for (int i = 1; i <= 8; i++) t.put(i * 3, i);\n    cout << t.capacity() << \" \" << t.size() << endl;\n    for (int i = 1; i <= 8; i++) cout << t.get(i * 3);\n    cout << endl;\n","tip":"rehash: new capacity nextPrime(2 * old capacity), every key must still be found afterwards (re-insert with put, do not copy slot i to slot i)."},{"name":"B: slots after a rehash","code":"    HashTable<int, string> t(5);\n    t.put(1, \"a\"); t.put(6, \"b\");\n    t.remove(6);\n    t.put(11, \"c\");\n    t.print();\n","tip":"Slots after a rehash: every key goes to its NEW home in the bigger table (put does that). DELETED entries of the old table are dropped."},{"name":"B: DELETED slots disappear","code":"    HashTable<int, int> t(7);\n    t.put(1, 1); t.put(2, 2); t.put(3, 3);\n    t.remove(2);\n    t.put(4, 4);\n    t.print();\n    for (int i = 5; i <= 8; i++) t.put(i, i);\n    cout << t.capacity() << \" \" << t.size() << endl;\n","tip":"DELETED slots disappear in a rehash: re-insert only ACTIVE entries into a table that starts all EMPTY with count = used = 0."},{"name":"B: strings, two rehashes","code":"    HashTable<string, int> t(3);\n    string w[] = { \"kizilay\", \"ulus\", \"sihhiye\", \"emek\", \"koru\", \"bilkent\", \"kolej\" };\n    for (int i = 0; i < 7; i++) t.put(w[i], i);\n    cout << t.capacity() << \" \" << t.size() << \" \" << t.get(\"koru\") << endl;\n    printVec(t.keys());\n","tip":"Two rehashes in a row: each one doubles to the next prime and resets count and used before re-inserting."},{"name":"C: load factor","code":"    HashTable<int, int> t(11);\n    cout << t.loadFactor() << endl;\n    t.put(1, 1); t.put(2, 2);\n    cout << t.loadFactor() << endl;\n    t.remove(1);\n    cout << t.loadFactor() << endl;\n","tip":"loadFactor = ACTIVE entries / capacity as a double: (double) count / capacity. Integer division gives 0; DELETED slots do not count."},{"name":"C: countDeleted","code":"    HashTable<int, int> t(11);\n    for (int i = 0; i < 5; i++) t.put(i, i);\n    t.remove(1); t.remove(3); t.remove(7);\n    cout << t.countDeleted() << \" \" << t.size() << \" \" << t.loadFactor() << endl;\n","tip":"countDeleted counts the slots whose state is DELETED (not EMPTY, not ACTIVE)."},{"name":"C: a DELETED slot can be reused","code":"    HashTable<int, int> t(7);\n    t.put(0, 0); t.put(7, 7);\n    t.remove(0);\n    cout << t.countDeleted();\n    t.put(14, 14);\n    cout << t.countDeleted() << endl;\n","tip":"Reusing a DELETED slot turns it ACTIVE again, so countDeleted goes down."},{"name":"C: after a rehash","code":"    HashTable<int, int> t(5);\n    t.put(1, 1); t.remove(1); t.put(2, 2); t.put(3, 3);\n    cout << t.countDeleted() << \" \" << t.capacity() << \" \" << t.loadFactor() << endl;\n    t.put(13, 13);\n    t.print();\n","tip":"After a rehash there are no DELETED slots, and keys sit at their home in the new capacity."}],"parts":[{"t":"Part A — isPrime / nextPrime","w":30,"tests":[0,1,2,3]},{"t":"Part B — rehash","w":30,"tests":[4,5,6,7]},{"t":"Part C — loadFactor / countDeleted","w":40,"tests":[8,9,10,11]}],"files":[{"name":"HashTable.h","starter":"#ifndef HASH_TABLE_H\n#define HASH_TABLE_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n\n#include \"NoSuchItemException.h\"\n\n// Open addressing with LINEAR probing and lazy deletion.\nenum EntryState { EMPTY, ACTIVE, DELETED };\n\ntemplate <class K, class V>\nstruct HashEntry {\n    K key;\n    V value;\n    EntryState state;\n\n    HashEntry() : key(), value(), state(EMPTY) {}\n};\n\n// hash of a key, BEFORE \"% capacity\"\ninline unsigned int hashOf(int key) {\n    return key < 0 ? (unsigned int)(-key) : (unsigned int)key;\n}\n\ninline unsigned int hashOf(const std::string &key) {\n    unsigned int h = 0;\n    for (size_t i = 0; i < key.length(); i++)\n        h = 37 * h + key[i];\n    return h;\n}\n\ntemplate <class K, class V>\nclass HashTable {\npublic:\n    HashTable(int capacity = 11);\n\n    bool put(const K &key, const V &value);   // insert, or update the value; true if the key is new\n    bool contains(const K &key) const;\n    V &get(const K &key);                     // NoSuchItemException if missing\n    const V &get(const K &key) const;\n    bool remove(const K &key);                // lazy: the slot becomes DELETED\n\n    int size() const;                         // number of ACTIVE entries\n    int capacity() const;\n    std::vector<K> keys() const;              // keys in slot order (index 0, 1, 2, ...)\n    void print() const;                       // one line per slot\n    double loadFactor() const;                // Part C\n    int countDeleted() const;                 // Part C\n\nprivate:\n    std::vector<HashEntry<K, V> > table;\n    int count;                                // ACTIVE slots\n    int used;                                 // ACTIVE + DELETED slots (they both lengthen probes)\n\n    int home(const K &key) const;             // hashOf(key) % capacity\n    int findSlot(const K &key) const;         // slot holding key, or -1\n    void rehash();                            // capacity -> nextPrime(2 * capacity), re-insert ACTIVE entries\n    static bool isPrime(int n);\n    static int nextPrime(int n);\n};\n\ntemplate <class K, class V>\nHashTable<K, V>::HashTable(int capacity) {\n    table.resize(nextPrime(capacity < 2 ? 2 : capacity));\n    count = 0;\n    used = 0;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::home(const K &key) const {\n    return (int)(hashOf(key) % (unsigned int)table.size());\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::findSlot(const K &key) const {\n    int m = (int)table.size();\n    int i = home(key);\n    for (int probes = 0; probes < m; probes++) {\n        if (table[i].state == EMPTY) return -1;                       // an EMPTY slot ends the search\n        if (table[i].state == ACTIVE && table[i].key == key) return i; // DELETED: keep going\n        i = (i + 1) % m;\n    }\n    return -1;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::put(const K &key, const V &value) {\n    int at = findSlot(key);\n    if (at != -1) {\n        table[at].value = value;\n        return false;\n    }\n    if (2 * (used + 1) > (int)table.size()) rehash();               // keep load (with DELETED) <= 0.5\n    int m = (int)table.size();\n    int i = home(key);\n    while (table[i].state == ACTIVE) i = (i + 1) % m;               // first EMPTY or DELETED slot\n    if (table[i].state == EMPTY) used++;\n    table[i].key = key;\n    table[i].value = value;\n    table[i].state = ACTIVE;\n    count++;\n    return true;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::contains(const K &key) const {\n    return findSlot(key) != -1;\n}\n\ntemplate <class K, class V>\nV &HashTable<K, V>::get(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nconst V &HashTable<K, V>::get(const K &key) const {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::remove(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) return false;\n    table[at].state = DELETED;\n    count--;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::size() const {\n    return count;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::capacity() const {\n    return (int)table.size();\n}\n\ntemplate <class K, class V>\nstd::vector<K> HashTable<K, V>::keys() const {\n    std::vector<K> out;\n    for (size_t i = 0; i < table.size(); i++)\n        if (table[i].state == ACTIVE) out.push_back(table[i].key);\n    return out;\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::print() const {\n    for (size_t i = 0; i < table.size(); i++) {\n        std::cout << \"[\" << i << \"] \";\n        if (table[i].state == ACTIVE) std::cout << table[i].key << \":\" << table[i].value;\n        else if (table[i].state == DELETED) std::cout << \"X\";\n        else std::cout << \"-\";\n        std::cout << std::endl;\n    }\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::rehash() {\n    /* TODO Part B */\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::isPrime(int n) {\n    /* TODO Part A */\n    return false;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::nextPrime(int n) {\n    /* TODO Part A */\n    return n;\n}\n\n// ======================= TODO =======================\n\ntemplate <class K, class V>\ndouble HashTable<K, V>::loadFactor() const {\n    /* TODO Part C */\n    return 0;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::countDeleted() const {\n    /* TODO Part C */\n    return 0;\n}\n\n#endif // HASH_TABLE_H\n","solution":"#ifndef HASH_TABLE_H\n#define HASH_TABLE_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n\n#include \"NoSuchItemException.h\"\n\n// Open addressing with LINEAR probing and lazy deletion.\nenum EntryState { EMPTY, ACTIVE, DELETED };\n\ntemplate <class K, class V>\nstruct HashEntry {\n    K key;\n    V value;\n    EntryState state;\n\n    HashEntry() : key(), value(), state(EMPTY) {}\n};\n\n// hash of a key, BEFORE \"% capacity\"\ninline unsigned int hashOf(int key) {\n    return key < 0 ? (unsigned int)(-key) : (unsigned int)key;\n}\n\ninline unsigned int hashOf(const std::string &key) {\n    unsigned int h = 0;\n    for (size_t i = 0; i < key.length(); i++)\n        h = 37 * h + key[i];\n    return h;\n}\n\ntemplate <class K, class V>\nclass HashTable {\npublic:\n    HashTable(int capacity = 11);\n\n    bool put(const K &key, const V &value);   // insert, or update the value; true if the key is new\n    bool contains(const K &key) const;\n    V &get(const K &key);                     // NoSuchItemException if missing\n    const V &get(const K &key) const;\n    bool remove(const K &key);                // lazy: the slot becomes DELETED\n\n    int size() const;                         // number of ACTIVE entries\n    int capacity() const;\n    std::vector<K> keys() const;              // keys in slot order (index 0, 1, 2, ...)\n    void print() const;                       // one line per slot\n    double loadFactor() const;                // Part C\n    int countDeleted() const;                 // Part C\n\nprivate:\n    std::vector<HashEntry<K, V> > table;\n    int count;                                // ACTIVE slots\n    int used;                                 // ACTIVE + DELETED slots (they both lengthen probes)\n\n    int home(const K &key) const;             // hashOf(key) % capacity\n    int findSlot(const K &key) const;         // slot holding key, or -1\n    void rehash();                            // capacity -> nextPrime(2 * capacity), re-insert ACTIVE entries\n    static bool isPrime(int n);\n    static int nextPrime(int n);\n};\n\ntemplate <class K, class V>\nHashTable<K, V>::HashTable(int capacity) {\n    table.resize(nextPrime(capacity < 2 ? 2 : capacity));\n    count = 0;\n    used = 0;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::home(const K &key) const {\n    return (int)(hashOf(key) % (unsigned int)table.size());\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::findSlot(const K &key) const {\n    int m = (int)table.size();\n    int i = home(key);\n    for (int probes = 0; probes < m; probes++) {\n        if (table[i].state == EMPTY) return -1;                       // an EMPTY slot ends the search\n        if (table[i].state == ACTIVE && table[i].key == key) return i; // DELETED: keep going\n        i = (i + 1) % m;\n    }\n    return -1;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::put(const K &key, const V &value) {\n    int at = findSlot(key);\n    if (at != -1) {\n        table[at].value = value;\n        return false;\n    }\n    if (2 * (used + 1) > (int)table.size()) rehash();               // keep load (with DELETED) <= 0.5\n    int m = (int)table.size();\n    int i = home(key);\n    while (table[i].state == ACTIVE) i = (i + 1) % m;               // first EMPTY or DELETED slot\n    if (table[i].state == EMPTY) used++;\n    table[i].key = key;\n    table[i].value = value;\n    table[i].state = ACTIVE;\n    count++;\n    return true;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::contains(const K &key) const {\n    return findSlot(key) != -1;\n}\n\ntemplate <class K, class V>\nV &HashTable<K, V>::get(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nconst V &HashTable<K, V>::get(const K &key) const {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::remove(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) return false;\n    table[at].state = DELETED;\n    count--;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::size() const {\n    return count;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::capacity() const {\n    return (int)table.size();\n}\n\ntemplate <class K, class V>\nstd::vector<K> HashTable<K, V>::keys() const {\n    std::vector<K> out;\n    for (size_t i = 0; i < table.size(); i++)\n        if (table[i].state == ACTIVE) out.push_back(table[i].key);\n    return out;\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::print() const {\n    for (size_t i = 0; i < table.size(); i++) {\n        std::cout << \"[\" << i << \"] \";\n        if (table[i].state == ACTIVE) std::cout << table[i].key << \":\" << table[i].value;\n        else if (table[i].state == DELETED) std::cout << \"X\";\n        else std::cout << \"-\";\n        std::cout << std::endl;\n    }\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::rehash() {\n    std::vector<HashEntry<K, V> > old = table;\n    table.clear();\n    table.resize(nextPrime(2 * (int)old.size()));\n    count = 0;\n    used = 0;\n    for (size_t i = 0; i < old.size(); i++)\n        if (old[i].state == ACTIVE) put(old[i].key, old[i].value);  // re-insert: every home slot changes\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::isPrime(int n) {\n    if (n < 2) return false;\n    for (int d = 2; d * d <= n; d++)\n        if (n % d == 0) return false;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::nextPrime(int n) {\n    while (!isPrime(n)) n++;\n    return n;\n}\n\n// ======================= TODO =======================\n\ntemplate <class K, class V>\ndouble HashTable<K, V>::loadFactor() const {\n    return (double)count / table.size();\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::countDeleted() const {\n    int n = 0;\n    for (size_t i = 0; i < table.size(); i++)\n        if (table[i].state == DELETED) n++;\n    return n;\n}\n\n#endif // HASH_TABLE_H\n"},{"name":"Graph.h","locked":true,"src":"#ifndef GRAPH_H\n#define GRAPH_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n#include <queue>\n#include <stack>\n#include <climits>\n\n#include \"HashTable.h\"\n#include \"NoSuchItemException.h\"\n\nstruct Edge {\n    int to;        // id of the other end\n    int weight;\n\n    Edge(int t, int w) : to(t), weight(w) {}\n};\n\n// Vertices have names; inside the graph each vertex is an id 0, 1, 2, ... (the order they were added).\nclass Graph {\npublic:\n    Graph(bool directed = false);\n\n    int addVertex(const std::string &name);                              // new id, or the existing id\n    void addEdge(const std::string &from, const std::string &to, int weight);   // adds missing vertices;\n                                                                         // undirected: stored in both lists\n    bool hasVertex(const std::string &name) const;\n    int idOf(const std::string &name) const;                             // NoSuchItemException if missing\n    const std::string &nameOf(int id) const;\n    int vertexCount() const;\n    int edgeCount() const;                                               // an undirected edge counts once\n    bool isDirected() const;\n    const std::vector<Edge> &neighbors(int id) const;                    // out-edges of id, in insertion order\n    int weightOf(const std::string &from, const std::string &to) const;  // -1 if there is no such edge\n    std::vector<std::string> bfsOrder(const std::string &start) const;  // names in BFS order from start\n    void print() const;\n\nprivate:\n    bool directed;\n    HashTable<std::string, int> ids;          // name -> id\n    std::vector<std::string> names;           // id -> name\n    std::vector<std::vector<Edge> > adj;      // id -> out-edges\n    int numEdges;\n};\n\n#endif // GRAPH_H\n"},{"name":"Graph.cpp","locked":true,"src":"#include \"Graph.h\"\n\nGraph::Graph(bool directed) {\n    this->directed = directed;\n    numEdges = 0;\n}\n\nint Graph::addVertex(const std::string &name) {\n    if (ids.contains(name)) return ids.get(name);\n    int id = (int)names.size();\n    ids.put(name, id);\n    names.push_back(name);\n    adj.push_back(std::vector<Edge>());\n    return id;\n}\n\nvoid Graph::addEdge(const std::string &from, const std::string &to, int weight) {\n    int u = addVertex(from);\n    int v = addVertex(to);\n    adj[u].push_back(Edge(v, weight));\n    if (!directed && u != v) adj[v].push_back(Edge(u, weight));\n    numEdges++;\n}\n\nbool Graph::hasVertex(const std::string &name) const {\n    return ids.contains(name);\n}\n\nint Graph::idOf(const std::string &name) const {\n    return ids.get(name);\n}\n\nconst std::string &Graph::nameOf(int id) const {\n    return names[id];\n}\n\nint Graph::vertexCount() const {\n    return (int)names.size();\n}\n\nint Graph::edgeCount() const {\n    return numEdges;\n}\n\nbool Graph::isDirected() const {\n    return directed;\n}\n\nconst std::vector<Edge> &Graph::neighbors(int id) const {\n    return adj[id];\n}\n\nint Graph::weightOf(const std::string &from, const std::string &to) const {\n    if (!hasVertex(from) || !hasVertex(to)) return -1;\n    int u = idOf(from), v = idOf(to);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (adj[u][i].to == v) return adj[u][i].weight;\n    return -1;\n}\n\nstd::vector<std::string> Graph::bfsOrder(const std::string &start) const {\n    std::vector<std::string> order;\n    int s = idOf(start);\n    std::vector<bool> seen(names.size(), false);\n    std::queue<int> q;\n    q.push(s);\n    seen[s] = true;\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        order.push_back(names[u]);\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (!seen[v]) {\n                seen[v] = true;\n                q.push(v);\n            }\n        }\n    }\n    return order;\n}\n\nvoid Graph::print() const {\n    for (size_t u = 0; u < names.size(); u++) {\n        std::cout << names[u] << \":\";\n        for (size_t i = 0; i < adj[u].size(); i++)\n            std::cout << \" \" << names[adj[u][i].to] << \"(\" << adj[u][i].weight << \")\";\n        std::cout << std::endl;\n    }\n}\n"},{"name":"MetroMap.h","locked":true,"src":"#ifndef METRO_MAP_H\n#define METRO_MAP_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// A metro network: stations joined by two-way connections; the weight is the travel time in minutes.\nclass MetroMap {\npublic:\n    MetroMap();\n\n    void addConnection(const std::string &a, const std::string &b, int minutes);\n    bool hasStation(const std::string &name) const;\n    int stationCount() const;\n    void print() const;\n\nprivate:\n    Graph net;    // undirected\n};\n\n#endif // METRO_MAP_H\n"},{"name":"MetroMap.cpp","locked":true,"src":"#include \"MetroMap.h\"\n\nMetroMap::MetroMap() : net(false) {\n}\n\nvoid MetroMap::addConnection(const std::string &a, const std::string &b, int minutes) {\n    net.addEdge(a, b, minutes);\n}\n\nbool MetroMap::hasStation(const std::string &name) const {\n    return net.hasVertex(name);\n}\n\nint MetroMap::stationCount() const {\n    return net.vertexCount();\n}\n\nvoid MetroMap::print() const {\n    net.print();\n}\n"},{"name":"CoursePlan.h","locked":true,"src":"#ifndef COURSE_PLAN_H\n#define COURSE_PLAN_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// Course prerequisites: an edge  pre -> course  means \"pre must be taken before course\".\nclass CoursePlan {\npublic:\n    CoursePlan();\n\n    void addCourse(const std::string &course);\n    void addPrerequisite(const std::string &pre, const std::string &course);\n    bool hasCourse(const std::string &course) const;\n    int courseCount() const;\n    void print() const;\n\nprivate:\n    Graph deps;   // directed\n};\n\n#endif // COURSE_PLAN_H\n"},{"name":"CoursePlan.cpp","locked":true,"src":"#include \"CoursePlan.h\"\n\nCoursePlan::CoursePlan() : deps(true) {\n}\n\nvoid CoursePlan::addCourse(const std::string &course) {\n    deps.addVertex(course);\n}\n\nvoid CoursePlan::addPrerequisite(const std::string &pre, const std::string &course) {\n    deps.addEdge(pre, course, 1);\n}\n\nbool CoursePlan::hasCourse(const std::string &course) const {\n    return deps.hasVertex(course);\n}\n\nint CoursePlan::courseCount() const {\n    return deps.vertexCount();\n}\n\nvoid CoursePlan::print() const {\n    deps.print();\n}\n"},{"name":"NoSuchItemException.h","locked":true,"src":"#ifndef NO_SUCH_ITEM_EXCEPTION_H\n#define NO_SUCH_ITEM_EXCEPTION_H\n\n#include <exception>\n\nclass NoSuchItemException : public std::exception {\npublic:\n    const char *what() const throw() { return \"No such item\"; }\n};\n\n#endif\n"},{"name":"proj_test.h","locked":true,"src":"#ifndef PROJ_TEST_H\n#define PROJ_TEST_H\n// Used by the tests (read-only).\n#include <iostream>\n#include <vector>\n#include <string>\n#include \"HashTable.h\"\n#include \"Graph.h\"\n#include \"MetroMap.h\"\n#include \"CoursePlan.h\"\nusing namespace std;\n\ntemplate <class X>\nvoid printVec(const vector<X> &v) {\n    cout << \"[\";\n    for (size_t i = 0; i < v.size(); i++) cout << (i ? \" \" : \"\") << v[i];\n    cout << \"]\" << endl;\n}\n\n// A small piece of the Ankara rail network (minutes between neighbouring stations).\nMetroMap ankara() {\n    MetroMap m;\n    m.addConnection(\"Kizilay\", \"Sihhiye\", 2);      // M1\n    m.addConnection(\"Sihhiye\", \"Ulus\", 3);\n    m.addConnection(\"Ulus\", \"Akkopru\", 4);\n    m.addConnection(\"Akkopru\", \"Batikent\", 6);\n    m.addConnection(\"Kizilay\", \"Necatibey\", 2);    // M2\n    m.addConnection(\"Necatibey\", \"Bilkent\", 7);\n    m.addConnection(\"Bilkent\", \"Koru\", 5);\n    m.addConnection(\"Asti\", \"Emek\", 3);            // Ankaray\n    m.addConnection(\"Emek\", \"Besevler\", 4);\n    m.addConnection(\"Besevler\", \"Maltepe\", 3);\n    m.addConnection(\"Maltepe\", \"Kizilay\", 3);\n    m.addConnection(\"Kizilay\", \"Kolej\", 2);\n    m.addConnection(\"Kolej\", \"Dikimevi\", 4);\n    m.addConnection(\"Besevler\", \"Sihhiye\", 5);     // a walking link: makes a cycle\n    return m;\n}\n\n// Prerequisites: pre -> course.\nCoursePlan samplePlan() {\n    CoursePlan c;\n    c.addPrerequisite(\"PROG101\", \"PROG102\");\n    c.addPrerequisite(\"PROG102\", \"DATA201\");\n    c.addPrerequisite(\"CALC101\", \"DISC202\");\n    c.addPrerequisite(\"DATA201\", \"ALGO301\");\n    c.addPrerequisite(\"DISC202\", \"ALGO301\");\n    c.addPrerequisite(\"DATA201\", \"DBMS351\");\n    c.addPrerequisite(\"ALGO301\", \"GRAF477\");\n    c.addCourse(\"PHYS105\");\n    return c;\n}\n#endif\n"}],"myTest":"#include \"proj_test.h\"\n\nint main()\n{\n    HashTable<int, int> t(5);\n    for (int i = 1; i <= 4; i++) t.put(i, i);\n    t.print();\n    return 0;\n}\n"});
Q({"id":"proj-chain","fam":"proj-extra","lab":3,"type":"app","support":"none","stepLimit":400000,"maxTrace":6000,"title":"Separate chaining: put → get / remove → rehash","target":["put","get","remove","rehash"],"desc":"<p><a href=\"#\" data-learn=\"h:5\">📘 Learn → Hashing, step 6</a> if chaining is new.</p><p><code>ChainTable.h</code> is a hash table with <b>separate chaining</b>: <code>buckets</code> is a <code>vector</code> of <code>list&lt;pair&lt;K, V&gt; &gt;</code>, and bucket <i>b</i> holds every (key, value) pair whose <code>home(key)</code> = <code>hashOf(key) % bucketCount</code> is <i>b</i>. <code>contains</code> is given: it shows how to walk one bucket with an iterator (<code>it-&gt;first</code> is the key, <code>it-&gt;second</code> the value). <i>The parts build on each other: do them in order.</i></p><p><b>Part A</b> <code>bool put(const K &amp;key, const V &amp;value)</code>: if the key is already in its bucket, overwrite its value and return false. Otherwise, if <code>count + 1 &gt; bucketCount()</code> call <code>rehash()</code> first (this starts working in Part C). Then <code>push_back</code> the pair to the END of <code>buckets[home(key)]</code>, <code>count++</code>, return true.</p><p><b>Part B</b> <code>V &amp;get(const K &amp;key)</code>: return the stored value <b>by reference</b>; throw <code>NoSuchItemException</code> if the key is not there. <code>bool remove(const K &amp;key)</code>: erase the pair from its list (<code>chain.erase(it)</code>), <code>count--</code>, return true; false if the key is not there.</p><p><b>Part C</b> <code>void rehash()</code>: the new bucket count is <code>nextPrime(2 * bucketCount())</code>. Start from empty buckets of that size and re-insert every old pair: old bucket 0 first, each list front to back, each pair to the back of its NEW home. <code>count</code> does not change.</p><p class=\"muted\">Allowed: vector, list, pair, iterators. Lists of pairs print as <code>b: (key,value) (key,value)</code>.</p>","hints":["A: walk buckets[home(key)] with an iterator; it->first == key → it->second = value; return false. Otherwise rehash if count + 1 > buckets.size(), push_back(make_pair(key, value)) into buckets[home(key)], count++.\nB: the same walk; get returns it->second, remove calls chain.erase(it).\nC: copy the old vector, clear + resize, re-insert.","Walk one bucket (a reference, so changes stick):\nstd::list<std::pair<K, V> > &chain = buckets[home(key)];\nfor (typename std::list<std::pair<K, V> >::iterator it = chain.begin(); it != chain.end(); ++it)\n    if (it->first == key) { ... }\nAfter rehash() call home(key) AGAIN: the bucket count has changed.","B: remove: if (it->first == key) { chain.erase(it); count--; return true; } — return right away, it is invalid after erase. get: return it->second; after the loop: throw NoSuchItemException();\nC: std::vector<std::list<std::pair<K, V> > > old = buckets; buckets.clear(); buckets.resize(nextPrime(2 * (int)old.size()));\nfor (size_t b = 0; b < old.size(); b++) for (each it in old[b]) buckets[home(it->first)].push_back(*it);"],"tests":[{"name":"A: keys go to their home bucket, in the order they come","code":"    ChainTable<int, string> t(7);\n    t.put(3, \"a\"); t.put(10, \"b\"); t.put(4, \"c\"); t.put(17, \"d\"); t.put(-4, \"e\");\n    cout << t.put(10, \"B\") << t.put(24, \"f\") << endl;\n    t.print();\n    cout << t.size() << \" \" << t.bucketCount() << endl;\n","tip":"A new key goes to the END of buckets[home(key)] (push_back), so 3, 10, 17 stay in that order in bucket 3; size() is count."},{"name":"A: put says true for a new key, false for an update","code":"    ChainTable<int, string> t(5);\n    cout << t.put(1, \"x\") << t.put(6, \"y\") << t.put(1, \"z\") << t.put(11, \"w\") << t.put(6, \"v\") << endl;\n    t.print();\n    cout << t.size() << endl;\n","tip":"Update: if the key is already in its bucket, overwrite its value (it->second = value) and return false without adding a pair or changing count."},{"name":"A: string keys","code":"    ChainTable<string, int> t(11);\n    t.put(\"ankara\", 6); t.put(\"izmir\", 35); t.put(\"bursa\", 16); t.put(\"konya\", 42); t.put(\"adana\", 1);\n    t.put(\"izmir\", 350);\n    printVec(t.keys());\n    t.print();\n    cout << t.size() << \" \" << t.longestChain() << endl;\n","tip":"String keys use the same rule: bucket home(key) = hashOf(key) % bucketCount; an update leaves the pair where it is."},{"name":"A: update deep in a long chain","code":"    ChainTable<int, int> t(7);\n    t.put(0, 1); t.put(7, 2); t.put(14, 3); t.put(21, 4); t.put(-7, 5);\n    cout << t.put(14, 99) << t.put(-7, 55) << t.put(28, 6) << endl;\n    t.print();\n    cout << t.size() << \" \" << t.longestChain() << endl;\n","tip":"The search for an update must walk the WHOLE bucket list, not only its first pair; a key further down the chain is still an update."},{"name":"B: get finds a key anywhere in its chain","code":"    ChainTable<int, int> t(7);\n    t.put(0, 10); t.put(7, 20); t.put(14, 30); t.put(21, 40); t.put(5, 50);\n    cout << t.get(21) << \" \" << t.get(0) << \" \" << t.get(14) << \" \" << t.get(5) << endl;\n    try { t.get(28); cout << \"found 28\" << endl; } catch (NoSuchItemException &e) { cout << \"NoSuchItem 28\" << endl; }\n    cout << t.put(7, 21) << endl;\n    t.get(14) = 140;\n    t.get(5) += 1;\n    cout << t.get(14) << \" \" << t.get(5) << endl;\n    t.print();\n","tip":"get walks buckets[home(key)] until it->first == key and returns it->second BY REFERENCE, so t.get(k) = x changes the stored value."},{"name":"B: get of a missing key throws","code":"    ChainTable<int, string> t(7);\n    t.put(3, \"c\"); t.put(10, \"j\");\n    try { cout << t.get(17) << endl; } catch (NoSuchItemException &e) { cout << \"NoSuchItem 17\" << endl; }\n    try { cout << t.get(4) << endl; } catch (NoSuchItemException &e) { cout << \"NoSuchItem 4\" << endl; }\n    cout << t.get(10) << \" \" << t.contains(17) << t.contains(10) << endl;\n","tip":"A key that is not in its bucket (also an empty bucket) must throw NoSuchItemException, after the loop ends without a match."},{"name":"B: remove from the front, the middle and the end of a chain","code":"    ChainTable<int, string> t(7);\n    t.put(1, \"a\"); t.put(8, \"b\"); t.put(15, \"c\"); t.put(22, \"d\"); t.put(2, \"e\");\n    cout << t.remove(8) << endl;\n    t.print();\n    cout << t.remove(1) << t.remove(22) << endl;\n    t.print();\n    cout << t.put(15, \"C\") << t.put(8, \"B\") << endl;\n    printVec(t.keys());\n    cout << t.size() << endl;\n","tip":"remove erases exactly that one pair from the list (chain.erase(it)), keeps the others in order, count--, and returns true."},{"name":"B: remove a missing key, then put it back","code":"    ChainTable<int, string> t(7);\n    cout << t.remove(5);\n    t.put(5, \"a\");\n    cout << t.remove(12) << t.remove(5) << t.remove(5) << endl;\n    t.put(12, \"b\"); t.put(5, \"c\");\n    t.print();\n    cout << t.size() << \" \" << t.contains(5) << t.contains(19) << endl;\n","tip":"A missing key (also one whose bucket is not empty) returns false and changes nothing; after a remove the same key can be put again, at the end of its bucket."},{"name":"C: the 8th key into 7 buckets rehashes to 17","code":"    ChainTable<int, int> t(7);\n    t.put(0, 0); t.put(3, 1); t.put(4, 2); t.put(6, 3); t.put(9, 4); t.put(12, 5); t.put(15, 6);\n    cout << t.bucketCount() << \" \";\n    cout << t.put(21, 7) << \" \";\n    cout << t.bucketCount() << \" \" << t.size() << \" \" << t.put(4, 40) << endl;\n    t.print();\n","tip":"Rehash when count + 1 > bucketCount, BEFORE the new pair is added: the new size is nextPrime(2 * bucketCount), and the new key goes to the END of home(key) in the NEW table."},{"name":"C: rehash keeps every pair and the chain order","code":"    ChainTable<int, int> t(5);\n    t.put(110, 0); t.put(0, 1); t.put(55, 2); t.put(25, 3); t.put(14, 4);\n    t.put(3, 5);\n    cout << t.bucketCount() << \" \" << t.size() << \" \" << t.get(55) << \" \" << t.get(14) << endl;\n    t.print();\n    printVec(t.keys());\n","tip":"Re-insert by walking the OLD buckets 0, 1, 2, ... and each list front to back, pushing every pair to the back of its new home: then pairs that meet again keep their old order."},{"name":"C: grow twice with string keys","code":"    ChainTable<string, int> t(2);\n    string w[10] = {\"fig\", \"kiwi\", \"plum\", \"pear\", \"lime\", \"date\", \"sloe\", \"mango\", \"yuzu\", \"apple\"};\n    for (int i = 0; i < 10; i++) { t.put(w[i], i); cout << t.bucketCount() << \" \"; }\n    cout << endl;\n    t.print();\n    cout << t.size() << \" \" << t.longestChain() << \" \" << t.get(\"sloe\") << endl;\n    cout << t.put(\"sloe\", 66) << t.remove(\"kiwi\") << t.remove(\"kiwi\") << t.put(\"kiwi\", 11) << endl;\n    t.print();\n","tip":"Two rehashes in a row (2 → 5 → 11 buckets), then an update and a remove: each rehash starts from EMPTY buckets of the new size and keeps every pair and count, so the steps after it still work."},{"name":"C: updates and removes do not rehash","code":"    ChainTable<int, string> t(3);\n    t.put(1, \"a\"); t.put(4, \"b\"); t.put(3, \"c\");\n    cout << t.put(4, \"B\") << \" \" << t.bucketCount() << \" \";\n    cout << t.remove(4) << \" \";\n    t.put(2, \"d\");\n    cout << t.bucketCount() << \" \";\n    t.put(5, \"e\");\n    cout << t.bucketCount() << \" \" << t.size() << endl;\n    t.print();\n    try { cout << t.get(4) << endl; } catch (NoSuchItemException &e) { cout << \"NoSuchItem 4\" << endl; }\n","tip":"Only a NEW key can trigger a rehash, and the test is count + 1 > bucketCount with the CURRENT count: an update or a remove before it changes that count."}],"parts":[{"t":"Part A — put (insert + update)","w":30,"tests":[0,1,2,3]},{"t":"Part B — get + remove","w":30,"tests":[4,5,6,7]},{"t":"Part C — rehash (load factor ≤ 1)","w":40,"tests":[8,9,10,11]}],"files":[{"name":"ChainTable.h","starter":"#ifndef CHAIN_TABLE_H\n#define CHAIN_TABLE_H\n\n#include <iostream>\n#include <list>\n#include <string>\n#include <utility>\n#include <vector>\n\n#include \"NoSuchItemException.h\"\n\n// SEPARATE CHAINING: bucket b is a list of the (key, value) pairs whose home is b.\n// A new pair goes to the END of its bucket's list.\n\n// hash of a key, BEFORE \"% bucketCount\"\ninline unsigned int hashOf(int key) {\n    return key < 0 ? (unsigned int)(-key) : (unsigned int)key;\n}\n\ninline unsigned int hashOf(const std::string &key) {\n    unsigned int h = 0;\n    for (size_t i = 0; i < key.length(); i++)\n        h = 37 * h + key[i];\n    return h;\n}\n\ntemplate <class K, class V>\nclass ChainTable {\npublic:\n    ChainTable(int n = 7);\n\n    bool put(const K &key, const V &value);   // insert at the END of its bucket, or update; true if the key is new\n    bool contains(const K &key) const;\n    V &get(const K &key);                     // NoSuchItemException if missing\n    bool remove(const K &key);                // true if the key was there\n\n    int size() const;                         // number of keys\n    int bucketCount() const;\n    int longestChain() const;                 // length of the longest bucket list\n    std::vector<K> keys() const;              // bucket 0, 1, 2, ...; inside a bucket front to back\n    void print() const;                       // one line per bucket\n\nprivate:\n    std::vector<std::list<std::pair<K, V> > > buckets;\n    int count;                                // number of keys\n\n    int home(const K &key) const;             // hashOf(key) % bucketCount\n    void rehash();                            // bucketCount -> nextPrime(2 * bucketCount), keep every pair\n    static bool isPrime(int n);\n    static int nextPrime(int n);\n};\n\ntemplate <class K, class V>\nChainTable<K, V>::ChainTable(int n) {\n    buckets.resize(nextPrime(n < 2 ? 2 : n));\n    count = 0;\n}\n\ntemplate <class K, class V>\nint ChainTable<K, V>::home(const K &key) const {\n    return (int)(hashOf(key) % (unsigned int)buckets.size());\n}\n\ntemplate <class K, class V>\nbool ChainTable<K, V>::contains(const K &key) const {\n    const std::list<std::pair<K, V> > &chain = buckets[home(key)];\n    for (typename std::list<std::pair<K, V> >::const_iterator it = chain.begin(); it != chain.end(); ++it)\n        if (it->first == key) return true;\n    return false;\n}\n\n// ======================= TODO =======================\n\ntemplate <class K, class V>\nbool ChainTable<K, V>::put(const K &key, const V &value) {\n    /* TODO Part A: update if the key is in its bucket; else (rehash if needed) push_back, count++ */\n    return false;\n}\n\ntemplate <class K, class V>\nV &ChainTable<K, V>::get(const K &key) {\n    /* TODO Part B: the value of key in its bucket; NoSuchItemException if it is not there */\n    throw NoSuchItemException();\n}\n\ntemplate <class K, class V>\nbool ChainTable<K, V>::remove(const K &key) {\n    /* TODO Part B: erase the pair from its bucket */\n    return false;\n}\n\ntemplate <class K, class V>\nvoid ChainTable<K, V>::rehash() {\n    /* TODO Part C: nextPrime(2 * bucketCount) empty buckets, then re-insert every old pair */\n}\n\n// ===================== END TODO =====================\n\ntemplate <class K, class V>\nint ChainTable<K, V>::size() const {\n    return count;\n}\n\ntemplate <class K, class V>\nint ChainTable<K, V>::bucketCount() const {\n    return (int)buckets.size();\n}\n\ntemplate <class K, class V>\nint ChainTable<K, V>::longestChain() const {\n    int best = 0;\n    for (size_t b = 0; b < buckets.size(); b++)\n        if ((int)buckets[b].size() > best) best = (int)buckets[b].size();\n    return best;\n}\n\ntemplate <class K, class V>\nstd::vector<K> ChainTable<K, V>::keys() const {\n    std::vector<K> out;\n    for (size_t b = 0; b < buckets.size(); b++)\n        for (typename std::list<std::pair<K, V> >::const_iterator it = buckets[b].begin(); it != buckets[b].end(); ++it)\n            out.push_back(it->first);\n    return out;\n}\n\ntemplate <class K, class V>\nvoid ChainTable<K, V>::print() const {\n    for (size_t b = 0; b < buckets.size(); b++) {\n        std::cout << b << \":\";\n        for (typename std::list<std::pair<K, V> >::const_iterator it = buckets[b].begin(); it != buckets[b].end(); ++it)\n            std::cout << \" (\" << it->first << \",\" << it->second << \")\";\n        std::cout << std::endl;\n    }\n}\n\ntemplate <class K, class V>\nbool ChainTable<K, V>::isPrime(int n) {\n    if (n < 2) return false;\n    for (int d = 2; d * d <= n; d++)\n        if (n % d == 0) return false;\n    return true;\n}\n\ntemplate <class K, class V>\nint ChainTable<K, V>::nextPrime(int n) {\n    while (!isPrime(n)) n++;\n    return n;\n}\n\n#endif // CHAIN_TABLE_H\n","solution":"#ifndef CHAIN_TABLE_H\n#define CHAIN_TABLE_H\n\n#include <iostream>\n#include <list>\n#include <string>\n#include <utility>\n#include <vector>\n\n#include \"NoSuchItemException.h\"\n\n// SEPARATE CHAINING: bucket b is a list of the (key, value) pairs whose home is b.\n// A new pair goes to the END of its bucket's list.\n\n// hash of a key, BEFORE \"% bucketCount\"\ninline unsigned int hashOf(int key) {\n    return key < 0 ? (unsigned int)(-key) : (unsigned int)key;\n}\n\ninline unsigned int hashOf(const std::string &key) {\n    unsigned int h = 0;\n    for (size_t i = 0; i < key.length(); i++)\n        h = 37 * h + key[i];\n    return h;\n}\n\ntemplate <class K, class V>\nclass ChainTable {\npublic:\n    ChainTable(int n = 7);\n\n    bool put(const K &key, const V &value);   // insert at the END of its bucket, or update; true if the key is new\n    bool contains(const K &key) const;\n    V &get(const K &key);                     // NoSuchItemException if missing\n    bool remove(const K &key);                // true if the key was there\n\n    int size() const;                         // number of keys\n    int bucketCount() const;\n    int longestChain() const;                 // length of the longest bucket list\n    std::vector<K> keys() const;              // bucket 0, 1, 2, ...; inside a bucket front to back\n    void print() const;                       // one line per bucket\n\nprivate:\n    std::vector<std::list<std::pair<K, V> > > buckets;\n    int count;                                // number of keys\n\n    int home(const K &key) const;             // hashOf(key) % bucketCount\n    void rehash();                            // bucketCount -> nextPrime(2 * bucketCount), keep every pair\n    static bool isPrime(int n);\n    static int nextPrime(int n);\n};\n\ntemplate <class K, class V>\nChainTable<K, V>::ChainTable(int n) {\n    buckets.resize(nextPrime(n < 2 ? 2 : n));\n    count = 0;\n}\n\ntemplate <class K, class V>\nint ChainTable<K, V>::home(const K &key) const {\n    return (int)(hashOf(key) % (unsigned int)buckets.size());\n}\n\ntemplate <class K, class V>\nbool ChainTable<K, V>::contains(const K &key) const {\n    const std::list<std::pair<K, V> > &chain = buckets[home(key)];\n    for (typename std::list<std::pair<K, V> >::const_iterator it = chain.begin(); it != chain.end(); ++it)\n        if (it->first == key) return true;\n    return false;\n}\n\n// ======================= TODO =======================\n\ntemplate <class K, class V>\nbool ChainTable<K, V>::put(const K &key, const V &value) {\n    std::list<std::pair<K, V> > &chain = buckets[home(key)];\n    for (typename std::list<std::pair<K, V> >::iterator it = chain.begin(); it != chain.end(); ++it)\n        if (it->first == key) {\n            it->second = value;                                  // update: no new key, no rehash\n            return false;\n        }\n    if (count + 1 > (int)buckets.size()) rehash();               // keep the load factor <= 1\n    buckets[home(key)].push_back(std::make_pair(key, value));    // home(key) again: the size may have changed\n    count++;\n    return true;\n}\n\ntemplate <class K, class V>\nV &ChainTable<K, V>::get(const K &key) {\n    std::list<std::pair<K, V> > &chain = buckets[home(key)];\n    for (typename std::list<std::pair<K, V> >::iterator it = chain.begin(); it != chain.end(); ++it)\n        if (it->first == key) return it->second;\n    throw NoSuchItemException();\n}\n\ntemplate <class K, class V>\nbool ChainTable<K, V>::remove(const K &key) {\n    std::list<std::pair<K, V> > &chain = buckets[home(key)];\n    for (typename std::list<std::pair<K, V> >::iterator it = chain.begin(); it != chain.end(); ++it)\n        if (it->first == key) {\n            chain.erase(it);                                     // it is invalid now: return at once\n            count--;\n            return true;\n        }\n    return false;\n}\n\ntemplate <class K, class V>\nvoid ChainTable<K, V>::rehash() {\n    std::vector<std::list<std::pair<K, V> > > old = buckets;     // copy: buckets is about to be replaced\n    buckets.clear();\n    buckets.resize(nextPrime(2 * (int)old.size()));\n    for (size_t b = 0; b < old.size(); b++)                      // old bucket 0 first,\n        for (typename std::list<std::pair<K, V> >::iterator it = old[b].begin(); it != old[b].end(); ++it)\n            buckets[home(it->first)].push_back(*it);             // front to back; count does not change\n}\n\n// ===================== END TODO =====================\n\ntemplate <class K, class V>\nint ChainTable<K, V>::size() const {\n    return count;\n}\n\ntemplate <class K, class V>\nint ChainTable<K, V>::bucketCount() const {\n    return (int)buckets.size();\n}\n\ntemplate <class K, class V>\nint ChainTable<K, V>::longestChain() const {\n    int best = 0;\n    for (size_t b = 0; b < buckets.size(); b++)\n        if ((int)buckets[b].size() > best) best = (int)buckets[b].size();\n    return best;\n}\n\ntemplate <class K, class V>\nstd::vector<K> ChainTable<K, V>::keys() const {\n    std::vector<K> out;\n    for (size_t b = 0; b < buckets.size(); b++)\n        for (typename std::list<std::pair<K, V> >::const_iterator it = buckets[b].begin(); it != buckets[b].end(); ++it)\n            out.push_back(it->first);\n    return out;\n}\n\ntemplate <class K, class V>\nvoid ChainTable<K, V>::print() const {\n    for (size_t b = 0; b < buckets.size(); b++) {\n        std::cout << b << \":\";\n        for (typename std::list<std::pair<K, V> >::const_iterator it = buckets[b].begin(); it != buckets[b].end(); ++it)\n            std::cout << \" (\" << it->first << \",\" << it->second << \")\";\n        std::cout << std::endl;\n    }\n}\n\ntemplate <class K, class V>\nbool ChainTable<K, V>::isPrime(int n) {\n    if (n < 2) return false;\n    for (int d = 2; d * d <= n; d++)\n        if (n % d == 0) return false;\n    return true;\n}\n\ntemplate <class K, class V>\nint ChainTable<K, V>::nextPrime(int n) {\n    while (!isPrime(n)) n++;\n    return n;\n}\n\n#endif // CHAIN_TABLE_H\n"},{"name":"NoSuchItemException.h","locked":true,"src":"#ifndef NO_SUCH_ITEM_EXCEPTION_H\n#define NO_SUCH_ITEM_EXCEPTION_H\n\n#include <exception>\n\nclass NoSuchItemException : public std::exception {\npublic:\n    const char *what() const throw() { return \"No such item\"; }\n};\n\n#endif\n"},{"name":"chain_test.h","locked":true,"src":"#ifndef CHAIN_TEST_H\n#define CHAIN_TEST_H\n// Used by the tests (read-only).\n#include <iostream>\n#include <vector>\n#include <string>\n#include \"ChainTable.h\"\nusing namespace std;\n\ntemplate <class X>\nvoid printVec(const vector<X> &v) {\n    cout << \"[\";\n    for (size_t i = 0; i < v.size(); i++) cout << (i ? \" \" : \"\") << v[i];\n    cout << \"]\" << endl;\n}\n#endif\n"}],"myTest":"#include \"chain_test.h\"\n\nint main()\n{\n    ChainTable<int, string> t(5);\n    t.put(1, \"a\"); t.put(6, \"b\"); t.put(11, \"c\");\n    t.print();\n    return 0;\n}\n"});
Q({"id":"proj-graph1","fam":"proj-warm","lab":3,"type":"app","support":"none","stepLimit":400000,"maxTrace":6000,"title":"W3 · Build the graph: addVertex → addEdge → terminals","target":["addVertex","addEdge","terminals"],"desc":"<p><a href=\"#\" data-learn=\"g:0\">📘 Learn → Graphs</a> first if \"adjacency list\" is new. <i>Later parts may use earlier ones: do them in order.</i></p><p class=\"bugtask\"><b>The given project</b> (read it first): <b>HashTable&lt;K,V&gt;</b> — open addressing, linear probing, slots are <code>EMPTY</code> / <code>ACTIVE</code> / <code>DELETED</code> → <b>Graph</b> — vertices have names, inside they are ids 0, 1, 2…; <code>HashTable&lt;string,int&gt; ids</code> maps name → id, <code>vector&lt;vector&lt;Edge&gt;&gt; adj</code> holds the out-edges → <b>MetroMap</b> (only <code>Graph net</code>, undirected, weight = minutes) and <b>CoursePlan</b> (only <code>Graph deps</code>, directed: pre → course). Each layer uses only the PUBLIC functions of the layer below. You may add helper functions as free functions in a .cpp file.</p><p><b>Part A</b> <code>int Graph::addVertex(const std::string &amp;name)</code>: if the name is already in <code>ids</code>, return its id. Otherwise its id is the next free number (<code>names.size()</code>): store name → id in <code>ids</code>, push the name to <code>names</code> and an empty edge list to <code>adj</code>, return the id.</p><p><b>Part B</b> <code>void Graph::addEdge(from, to, weight)</code>: get both ids with addVertex (it creates missing vertices). Push <code>Edge(v, weight)</code> to <code>adj[u]</code>. If the graph is <b>undirected</b> and u ≠ v, also push <code>Edge(u, weight)</code> to <code>adj[v]</code>. <code>numEdges++</code> once.</p><p><b>Part C</b> <code>std::vector&lt;std::string&gt; MetroMap::terminals() const</code>: the stations with exactly <b>one</b> connection (end of a line), sorted alphabetically. MetroMap only has <code>net</code>: use <code>net.vertexCount()</code>, <code>net.neighbors(id)</code>, <code>net.nameOf(id)</code>. <code>std::sort</code> is allowed.</p>","hints":["A: ids.contains(name) → return ids.get(name). New: int id = (int)names.size(); ids.put(name, id); names.push_back(name); adj.push_back(std::vector<Edge>()); return id;","B skeleton:\nint u = addVertex(from), v = addVertex(to);\nadj[u].push_back(Edge(v, weight));\nif (/* undirected and not a self loop */) adj[v].push_back(Edge(u, weight));\nnumEdges++;\nC: loop id = 0 .. net.vertexCount() - 1, check net.neighbors(id).size() == 1.","B: if (!directed && u != v) adj[v].push_back(Edge(u, weight));\nC: for (int id = 0; id < net.vertexCount(); id++) if (net.neighbors(id).size() == 1) out.push_back(net.nameOf(id)); std::sort(out.begin(), out.end()); return out;"],"tests":[{"name":"A: ids 0, 1, 2 in order","code":"    Graph g;\n    cout << g.addVertex(\"Ulus\") << g.addVertex(\"Kizilay\") << g.addVertex(\"Emek\") << \" \" << g.vertexCount() << endl;\n    cout << g.nameOf(1) << \" \" << g.idOf(\"Emek\") << endl;\n","tip":"Ids are 0, 1, 2… in the order names first appear: id = names.size(), store name → id in ids, push the name and an empty edge list."},{"name":"A: an existing name keeps its id","code":"    Graph g;\n    g.addVertex(\"a\"); g.addVertex(\"b\");\n    cout << g.addVertex(\"a\") << g.addVertex(\"b\") << g.addVertex(\"c\") << \" \" << g.vertexCount() << endl;\n","tip":"An existing name keeps its id: check ids first and return that id, without adding anything."},{"name":"A: hasVertex / idOf","code":"    Graph g;\n    g.addVertex(\"x\");\n    cout << g.hasVertex(\"x\") << g.hasVertex(\"y\") << endl;\n    try { cout << g.idOf(\"y\") << endl; } catch (NoSuchItemException &) { cout << \"NoSuchItemException\" << endl; }\n","tip":"hasVertex / idOf use ids; idOf of a missing name throws (the given code does that once addVertex stored the name)."},{"name":"A: many vertices (the name table grows)","code":"    Graph g;\n    for (int i = 0; i < 12; i++) g.addVertex(string(1, (char)('a' + i)));\n    cout << g.vertexCount() << \" \" << g.idOf(\"k\") << \" \" << g.nameOf(11) << endl;\n","tip":"Many vertices: every new name gets a new id and its own empty edge list in adj."},{"name":"B: undirected = both lists","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3); g.addEdge(\"D\", \"D\", 9);\n    g.print();\n    cout << g.edgeCount() << endl;\n","tip":"Undirected: push Edge(v, w) to adj[u] and Edge(u, w) to adj[v]; numEdges++ once per addEdge. A self loop u == u is stored once."},{"name":"B: directed = one list","code":"    Graph g(true);\n    g.addEdge(\"A\", \"B\", 1); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"B\", \"D\", 1); g.addEdge(\"C\", \"D\", 1); g.addEdge(\"D\", \"E\", 1);\n    g.print();\n    cout << g.edgeCount() << endl;\n","tip":"Directed: only adj[u] gets the edge."},{"name":"B: weights","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    cout << g.weightOf(\"C\", \"B\") << \" \" << g.weightOf(\"B\", \"C\") << \" \" << g.weightOf(\"A\", \"D\") << endl;\n    Graph d(true);\n    d.addEdge(\"A\", \"B\", 2); d.addEdge(\"B\", \"C\", 6);\n    cout << d.weightOf(\"A\", \"B\") << \" \" << d.weightOf(\"B\", \"A\") << \" \" << d.weightOf(\"B\", \"C\") << \" \" << d.edgeCount() << endl;\n","tip":"Weights: store the given weight in both directions of an undirected edge; directed edges exist only one way (weightOf back is -1). edgeCount counts each addEdge once."},{"name":"B: self loop stored once","code":"    Graph g;\n    g.addEdge(\"A\", \"A\", 7); g.addEdge(\"A\", \"B\", 1);\n    g.print();\n    cout << g.edgeCount() << \" \" << g.weightOf(\"A\", \"A\") << endl;\n    Graph d(true);\n    d.addEdge(\"X\", \"X\", 2); d.addEdge(\"X\", \"Y\", 3);\n    d.print();\n    cout << d.edgeCount() << endl;\n","tip":"A self loop (A–A) is stored ONCE, even in an undirected graph: when u == v add it to one list only. It still counts as one edge."},{"name":"C: Ankara","code":"    MetroMap m = ankara();\n    printVec(m.terminals());\n","tip":"Terminals = stations with exactly one neighbour, sorted alphabetically."},{"name":"C: one connection","code":"    MetroMap m;\n    m.addConnection(\"Y\", \"X\", 3);\n    printVec(m.terminals());\n","tip":"One connection: both ends are terminals, sorted alphabetically."},{"name":"C: empty and a triangle","code":"    MetroMap e;\n    printVec(e.terminals());\n    MetroMap t;\n    t.addConnection(\"A\", \"B\", 1); t.addConnection(\"B\", \"C\", 1); t.addConnection(\"C\", \"A\", 1);\n    printVec(t.terminals());\n    MetroMap l;\n    l.addConnection(\"P\", \"Q\", 1); l.addConnection(\"Q\", \"R\", 1);\n    printVec(l.terminals());\n","tip":"An empty map has no terminals; a triangle has none either (every station has 2 neighbours); a line P–Q–R has P and R."},{"name":"C: a new connection removes a terminal","code":"    MetroMap m = ankara();\n    m.addConnection(\"Koru\", \"Batikent\", 30);\n    printVec(m.terminals());\n","tip":"A new connection can turn a terminal into a middle station: recount the neighbours every time terminals() is called."}],"parts":[{"t":"Part A — Graph::addVertex","w":30,"tests":[0,1,2,3]},{"t":"Part B — Graph::addEdge","w":30,"tests":[4,5,6,7]},{"t":"Part C — MetroMap::terminals","w":40,"tests":[8,9,10,11]}],"files":[{"name":"HashTable.h","locked":true,"src":"#ifndef HASH_TABLE_H\n#define HASH_TABLE_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n\n#include \"NoSuchItemException.h\"\n\n// Open addressing with LINEAR probing and lazy deletion.\nenum EntryState { EMPTY, ACTIVE, DELETED };\n\ntemplate <class K, class V>\nstruct HashEntry {\n    K key;\n    V value;\n    EntryState state;\n\n    HashEntry() : key(), value(), state(EMPTY) {}\n};\n\n// hash of a key, BEFORE \"% capacity\"\ninline unsigned int hashOf(int key) {\n    return key < 0 ? (unsigned int)(-key) : (unsigned int)key;\n}\n\ninline unsigned int hashOf(const std::string &key) {\n    unsigned int h = 0;\n    for (size_t i = 0; i < key.length(); i++)\n        h = 37 * h + key[i];\n    return h;\n}\n\ntemplate <class K, class V>\nclass HashTable {\npublic:\n    HashTable(int capacity = 11);\n\n    bool put(const K &key, const V &value);   // insert, or update the value; true if the key is new\n    bool contains(const K &key) const;\n    V &get(const K &key);                     // NoSuchItemException if missing\n    const V &get(const K &key) const;\n    bool remove(const K &key);                // lazy: the slot becomes DELETED\n\n    int size() const;                         // number of ACTIVE entries\n    int capacity() const;\n    std::vector<K> keys() const;              // keys in slot order (index 0, 1, 2, ...)\n    void print() const;                       // one line per slot\n\nprivate:\n    std::vector<HashEntry<K, V> > table;\n    int count;                                // ACTIVE slots\n    int used;                                 // ACTIVE + DELETED slots (they both lengthen probes)\n\n    int home(const K &key) const;             // hashOf(key) % capacity\n    int findSlot(const K &key) const;         // slot holding key, or -1\n    void rehash();                            // capacity -> nextPrime(2 * capacity), re-insert ACTIVE entries\n    static bool isPrime(int n);\n    static int nextPrime(int n);\n};\n\ntemplate <class K, class V>\nHashTable<K, V>::HashTable(int capacity) {\n    table.resize(nextPrime(capacity < 2 ? 2 : capacity));\n    count = 0;\n    used = 0;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::home(const K &key) const {\n    return (int)(hashOf(key) % (unsigned int)table.size());\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::findSlot(const K &key) const {\n    int m = (int)table.size();\n    int i = home(key);\n    for (int probes = 0; probes < m; probes++) {\n        if (table[i].state == EMPTY) return -1;                       // an EMPTY slot ends the search\n        if (table[i].state == ACTIVE && table[i].key == key) return i; // DELETED: keep going\n        i = (i + 1) % m;\n    }\n    return -1;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::put(const K &key, const V &value) {\n    int at = findSlot(key);\n    if (at != -1) {\n        table[at].value = value;\n        return false;\n    }\n    if (2 * (used + 1) > (int)table.size()) rehash();               // keep load (with DELETED) <= 0.5\n    int m = (int)table.size();\n    int i = home(key);\n    while (table[i].state == ACTIVE) i = (i + 1) % m;               // first EMPTY or DELETED slot\n    if (table[i].state == EMPTY) used++;\n    table[i].key = key;\n    table[i].value = value;\n    table[i].state = ACTIVE;\n    count++;\n    return true;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::contains(const K &key) const {\n    return findSlot(key) != -1;\n}\n\ntemplate <class K, class V>\nV &HashTable<K, V>::get(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nconst V &HashTable<K, V>::get(const K &key) const {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::remove(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) return false;\n    table[at].state = DELETED;\n    count--;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::size() const {\n    return count;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::capacity() const {\n    return (int)table.size();\n}\n\ntemplate <class K, class V>\nstd::vector<K> HashTable<K, V>::keys() const {\n    std::vector<K> out;\n    for (size_t i = 0; i < table.size(); i++)\n        if (table[i].state == ACTIVE) out.push_back(table[i].key);\n    return out;\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::print() const {\n    for (size_t i = 0; i < table.size(); i++) {\n        std::cout << \"[\" << i << \"] \";\n        if (table[i].state == ACTIVE) std::cout << table[i].key << \":\" << table[i].value;\n        else if (table[i].state == DELETED) std::cout << \"X\";\n        else std::cout << \"-\";\n        std::cout << std::endl;\n    }\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::rehash() {\n    std::vector<HashEntry<K, V> > old = table;\n    table.clear();\n    table.resize(nextPrime(2 * (int)old.size()));\n    count = 0;\n    used = 0;\n    for (size_t i = 0; i < old.size(); i++)\n        if (old[i].state == ACTIVE) put(old[i].key, old[i].value);  // re-insert: every home slot changes\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::isPrime(int n) {\n    if (n < 2) return false;\n    for (int d = 2; d * d <= n; d++)\n        if (n % d == 0) return false;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::nextPrime(int n) {\n    while (!isPrime(n)) n++;\n    return n;\n}\n\n#endif // HASH_TABLE_H\n"},{"name":"Graph.h","locked":true,"src":"#ifndef GRAPH_H\n#define GRAPH_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n#include <queue>\n#include <stack>\n#include <climits>\n\n#include \"HashTable.h\"\n#include \"NoSuchItemException.h\"\n\nstruct Edge {\n    int to;        // id of the other end\n    int weight;\n\n    Edge(int t, int w) : to(t), weight(w) {}\n};\n\n// Vertices have names; inside the graph each vertex is an id 0, 1, 2, ... (the order they were added).\nclass Graph {\npublic:\n    Graph(bool directed = false);\n\n    int addVertex(const std::string &name);                              // new id, or the existing id\n    void addEdge(const std::string &from, const std::string &to, int weight);   // adds missing vertices;\n                                                                         // undirected: stored in both lists\n    bool hasVertex(const std::string &name) const;\n    int idOf(const std::string &name) const;                             // NoSuchItemException if missing\n    const std::string &nameOf(int id) const;\n    int vertexCount() const;\n    int edgeCount() const;                                               // an undirected edge counts once\n    bool isDirected() const;\n    const std::vector<Edge> &neighbors(int id) const;                    // out-edges of id, in insertion order\n    int weightOf(const std::string &from, const std::string &to) const;  // -1 if there is no such edge\n    std::vector<std::string> bfsOrder(const std::string &start) const;  // names in BFS order from start\n    void print() const;\n\nprivate:\n    bool directed;\n    HashTable<std::string, int> ids;          // name -> id\n    std::vector<std::string> names;           // id -> name\n    std::vector<std::vector<Edge> > adj;      // id -> out-edges\n    int numEdges;\n};\n\n#endif // GRAPH_H\n"},{"name":"Graph.cpp","starter":"#include \"Graph.h\"\n\nGraph::Graph(bool directed) {\n    this->directed = directed;\n    numEdges = 0;\n}\n\nint Graph::addVertex(const std::string &name) {\n    /* TODO Part A */\n    return -1;\n}\n\nvoid Graph::addEdge(const std::string &from, const std::string &to, int weight) {\n    /* TODO Part B */\n}\n\nbool Graph::hasVertex(const std::string &name) const {\n    return ids.contains(name);\n}\n\nint Graph::idOf(const std::string &name) const {\n    return ids.get(name);\n}\n\nconst std::string &Graph::nameOf(int id) const {\n    return names[id];\n}\n\nint Graph::vertexCount() const {\n    return (int)names.size();\n}\n\nint Graph::edgeCount() const {\n    return numEdges;\n}\n\nbool Graph::isDirected() const {\n    return directed;\n}\n\nconst std::vector<Edge> &Graph::neighbors(int id) const {\n    return adj[id];\n}\n\nint Graph::weightOf(const std::string &from, const std::string &to) const {\n    if (!hasVertex(from) || !hasVertex(to)) return -1;\n    int u = idOf(from), v = idOf(to);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (adj[u][i].to == v) return adj[u][i].weight;\n    return -1;\n}\n\nstd::vector<std::string> Graph::bfsOrder(const std::string &start) const {\n    std::vector<std::string> order;\n    int s = idOf(start);\n    std::vector<bool> seen(names.size(), false);\n    std::queue<int> q;\n    q.push(s);\n    seen[s] = true;\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        order.push_back(names[u]);\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (!seen[v]) {\n                seen[v] = true;\n                q.push(v);\n            }\n        }\n    }\n    return order;\n}\n\nvoid Graph::print() const {\n    for (size_t u = 0; u < names.size(); u++) {\n        std::cout << names[u] << \":\";\n        for (size_t i = 0; i < adj[u].size(); i++)\n            std::cout << \" \" << names[adj[u][i].to] << \"(\" << adj[u][i].weight << \")\";\n        std::cout << std::endl;\n    }\n}\n","solution":"#include \"Graph.h\"\n\nGraph::Graph(bool directed) {\n    this->directed = directed;\n    numEdges = 0;\n}\n\nint Graph::addVertex(const std::string &name) {\n    if (ids.contains(name)) return ids.get(name);\n    int id = (int)names.size();\n    ids.put(name, id);\n    names.push_back(name);\n    adj.push_back(std::vector<Edge>());\n    return id;\n}\n\nvoid Graph::addEdge(const std::string &from, const std::string &to, int weight) {\n    int u = addVertex(from);\n    int v = addVertex(to);\n    adj[u].push_back(Edge(v, weight));\n    if (!directed && u != v) adj[v].push_back(Edge(u, weight));\n    numEdges++;\n}\n\nbool Graph::hasVertex(const std::string &name) const {\n    return ids.contains(name);\n}\n\nint Graph::idOf(const std::string &name) const {\n    return ids.get(name);\n}\n\nconst std::string &Graph::nameOf(int id) const {\n    return names[id];\n}\n\nint Graph::vertexCount() const {\n    return (int)names.size();\n}\n\nint Graph::edgeCount() const {\n    return numEdges;\n}\n\nbool Graph::isDirected() const {\n    return directed;\n}\n\nconst std::vector<Edge> &Graph::neighbors(int id) const {\n    return adj[id];\n}\n\nint Graph::weightOf(const std::string &from, const std::string &to) const {\n    if (!hasVertex(from) || !hasVertex(to)) return -1;\n    int u = idOf(from), v = idOf(to);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (adj[u][i].to == v) return adj[u][i].weight;\n    return -1;\n}\n\nstd::vector<std::string> Graph::bfsOrder(const std::string &start) const {\n    std::vector<std::string> order;\n    int s = idOf(start);\n    std::vector<bool> seen(names.size(), false);\n    std::queue<int> q;\n    q.push(s);\n    seen[s] = true;\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        order.push_back(names[u]);\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (!seen[v]) {\n                seen[v] = true;\n                q.push(v);\n            }\n        }\n    }\n    return order;\n}\n\nvoid Graph::print() const {\n    for (size_t u = 0; u < names.size(); u++) {\n        std::cout << names[u] << \":\";\n        for (size_t i = 0; i < adj[u].size(); i++)\n            std::cout << \" \" << names[adj[u][i].to] << \"(\" << adj[u][i].weight << \")\";\n        std::cout << std::endl;\n    }\n}\n"},{"name":"MetroMap.h","locked":true,"src":"#ifndef METRO_MAP_H\n#define METRO_MAP_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// A metro network: stations joined by two-way connections; the weight is the travel time in minutes.\nclass MetroMap {\npublic:\n    MetroMap();\n\n    void addConnection(const std::string &a, const std::string &b, int minutes);\n    bool hasStation(const std::string &name) const;\n    int stationCount() const;\n    std::vector<std::string> terminals() const;   // Part C\n    void print() const;\n\nprivate:\n    Graph net;    // undirected\n};\n\n#endif // METRO_MAP_H\n"},{"name":"MetroMap.cpp","starter":"#include \"MetroMap.h\"\n#include <algorithm>\n\nMetroMap::MetroMap() : net(false) {\n}\n\nvoid MetroMap::addConnection(const std::string &a, const std::string &b, int minutes) {\n    net.addEdge(a, b, minutes);\n}\n\nbool MetroMap::hasStation(const std::string &name) const {\n    return net.hasVertex(name);\n}\n\nint MetroMap::stationCount() const {\n    return net.vertexCount();\n}\n\nvoid MetroMap::print() const {\n    net.print();\n}\n\n// ======================= TODO =======================\n\nstd::vector<std::string> MetroMap::terminals() const {\n    /* TODO Part C */\n    return std::vector<std::string>();\n}\n","solution":"#include \"MetroMap.h\"\n#include <algorithm>\n\nMetroMap::MetroMap() : net(false) {\n}\n\nvoid MetroMap::addConnection(const std::string &a, const std::string &b, int minutes) {\n    net.addEdge(a, b, minutes);\n}\n\nbool MetroMap::hasStation(const std::string &name) const {\n    return net.hasVertex(name);\n}\n\nint MetroMap::stationCount() const {\n    return net.vertexCount();\n}\n\nvoid MetroMap::print() const {\n    net.print();\n}\n\n// ======================= TODO =======================\n\nstd::vector<std::string> MetroMap::terminals() const {\n    std::vector<std::string> out;\n    for (int id = 0; id < net.vertexCount(); id++)\n        if (net.neighbors(id).size() == 1) out.push_back(net.nameOf(id));\n    std::sort(out.begin(), out.end());\n    return out;\n}\n"},{"name":"CoursePlan.h","locked":true,"src":"#ifndef COURSE_PLAN_H\n#define COURSE_PLAN_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// Course prerequisites: an edge  pre -> course  means \"pre must be taken before course\".\nclass CoursePlan {\npublic:\n    CoursePlan();\n\n    void addCourse(const std::string &course);\n    void addPrerequisite(const std::string &pre, const std::string &course);\n    bool hasCourse(const std::string &course) const;\n    int courseCount() const;\n    void print() const;\n\nprivate:\n    Graph deps;   // directed\n};\n\n#endif // COURSE_PLAN_H\n"},{"name":"CoursePlan.cpp","locked":true,"src":"#include \"CoursePlan.h\"\n\nCoursePlan::CoursePlan() : deps(true) {\n}\n\nvoid CoursePlan::addCourse(const std::string &course) {\n    deps.addVertex(course);\n}\n\nvoid CoursePlan::addPrerequisite(const std::string &pre, const std::string &course) {\n    deps.addEdge(pre, course, 1);\n}\n\nbool CoursePlan::hasCourse(const std::string &course) const {\n    return deps.hasVertex(course);\n}\n\nint CoursePlan::courseCount() const {\n    return deps.vertexCount();\n}\n\nvoid CoursePlan::print() const {\n    deps.print();\n}\n"},{"name":"NoSuchItemException.h","locked":true,"src":"#ifndef NO_SUCH_ITEM_EXCEPTION_H\n#define NO_SUCH_ITEM_EXCEPTION_H\n\n#include <exception>\n\nclass NoSuchItemException : public std::exception {\npublic:\n    const char *what() const throw() { return \"No such item\"; }\n};\n\n#endif\n"},{"name":"proj_test.h","locked":true,"src":"#ifndef PROJ_TEST_H\n#define PROJ_TEST_H\n// Used by the tests (read-only).\n#include <iostream>\n#include <vector>\n#include <string>\n#include \"HashTable.h\"\n#include \"Graph.h\"\n#include \"MetroMap.h\"\n#include \"CoursePlan.h\"\nusing namespace std;\n\ntemplate <class X>\nvoid printVec(const vector<X> &v) {\n    cout << \"[\";\n    for (size_t i = 0; i < v.size(); i++) cout << (i ? \" \" : \"\") << v[i];\n    cout << \"]\" << endl;\n}\n\n// A small piece of the Ankara rail network (minutes between neighbouring stations).\nMetroMap ankara() {\n    MetroMap m;\n    m.addConnection(\"Kizilay\", \"Sihhiye\", 2);      // M1\n    m.addConnection(\"Sihhiye\", \"Ulus\", 3);\n    m.addConnection(\"Ulus\", \"Akkopru\", 4);\n    m.addConnection(\"Akkopru\", \"Batikent\", 6);\n    m.addConnection(\"Kizilay\", \"Necatibey\", 2);    // M2\n    m.addConnection(\"Necatibey\", \"Bilkent\", 7);\n    m.addConnection(\"Bilkent\", \"Koru\", 5);\n    m.addConnection(\"Asti\", \"Emek\", 3);            // Ankaray\n    m.addConnection(\"Emek\", \"Besevler\", 4);\n    m.addConnection(\"Besevler\", \"Maltepe\", 3);\n    m.addConnection(\"Maltepe\", \"Kizilay\", 3);\n    m.addConnection(\"Kizilay\", \"Kolej\", 2);\n    m.addConnection(\"Kolej\", \"Dikimevi\", 4);\n    m.addConnection(\"Besevler\", \"Sihhiye\", 5);     // a walking link: makes a cycle\n    return m;\n}\n\n// Prerequisites: pre -> course.\nCoursePlan samplePlan() {\n    CoursePlan c;\n    c.addPrerequisite(\"PROG101\", \"PROG102\");\n    c.addPrerequisite(\"PROG102\", \"DATA201\");\n    c.addPrerequisite(\"CALC101\", \"DISC202\");\n    c.addPrerequisite(\"DATA201\", \"ALGO301\");\n    c.addPrerequisite(\"DISC202\", \"ALGO301\");\n    c.addPrerequisite(\"DATA201\", \"DBMS351\");\n    c.addPrerequisite(\"ALGO301\", \"GRAF477\");\n    c.addCourse(\"PHYS105\");\n    return c;\n}\n#endif\n"}],"myTest":"#include \"proj_test.h\"\n\nint main()\n{\n    Graph g;\n    g.addEdge(\"A\", \"B\", 4);\n    g.print();\n    return 0;\n}\n"});
Q({"id":"proj-bfs","fam":"proj-warm","lab":3,"type":"app","support":"none","stepLimit":400000,"maxTrace":6000,"title":"W4 · BFS: bfsOrder → hops → fewest-stops route","target":["bfsOrder","hops","route"],"desc":"<p><a href=\"#\" data-learn=\"g:1\">📘 Learn → Graphs → BFS</a> shows the queue step by step. <i>Later parts may use earlier ones: do them in order.</i></p><p class=\"bugtask\"><b>The given project</b> (read it first): <b>HashTable&lt;K,V&gt;</b> — open addressing, linear probing, slots are <code>EMPTY</code> / <code>ACTIVE</code> / <code>DELETED</code> → <b>Graph</b> — vertices have names, inside they are ids 0, 1, 2…; <code>HashTable&lt;string,int&gt; ids</code> maps name → id, <code>vector&lt;vector&lt;Edge&gt;&gt; adj</code> holds the out-edges → <b>MetroMap</b> (only <code>Graph net</code>, undirected, weight = minutes) and <b>CoursePlan</b> (only <code>Graph deps</code>, directed: pre → course). Each layer uses only the PUBLIC functions of the layer below. You may add helper functions as free functions in a .cpp file.</p><p><b>Part A</b> <code>std::vector&lt;std::string&gt; Graph::bfsOrder(const std::string &amp;start) const</code>: the names in BFS order from start. Use <code>std::queue&lt;int&gt;</code> and a <code>vector&lt;bool&gt; seen</code>; mark a vertex seen when you <b>push</b> it (not when you pop it), visit neighbors in <code>adj</code> order. Missing start → let <code>idOf</code> throw.</p><p><b>Part B</b> <code>int Graph::hops(from, to) const</code>: the smallest number of edges from → to (weights ignored). 0 if from == to, −1 if unreachable; a missing name throws NoSuchItemException (idOf does that). Keep <code>vector&lt;int&gt; dist(n, -1)</code>: dist[v] = dist[u] + 1 when v is first seen.</p><p><b>Part C</b> <code>std::vector&lt;std::string&gt; MetroMap::route(from, to) const</code>: the station names on a fewest-stops route, from first to last. Empty vector if a station is unknown or there is no route. Do BFS through the public Graph API (<code>net.idOf</code>, <code>net.neighbors</code>, <code>net.nameOf</code>) and remember each station's <b>parent</b>; then walk back from <code>to</code> and reverse.</p>","hints":["A: seen[s] = true; q.push(s); while (!q.empty()) { u = front; pop; order.push_back(names[u]); for each edge of adj[u]: if (!seen[v]) { seen[v] = true; q.push(v); } }\nB: the same loop with dist instead of seen.","C skeleton:\nvector<int> parent(net.vertexCount(), -2); parent[s] = -1; q.push(s);\nBFS: when v is new → parent[v] = u;\nafter BFS: if (parent[t] == -2) return {} ;\nfor (int v = t; v != -1; v = parent[v]) path.push_back(net.nameOf(v));\nstd::reverse(path.begin(), path.end());","B: int s = idOf(from), t = idOf(to); vector<int> dist(names.size(), -1); dist[s] = 0; q.push(s); while (!q.empty()) { int u = q.front(); q.pop(); if (u == t) return dist[u]; for (...) if (dist[v] == -1) { dist[v] = dist[u] + 1; q.push(v); } } return -1;"],"tests":[{"name":"A: small graph","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    printVec(g.bfsOrder(\"A\"));\n    printVec(g.bfsOrder(\"D\"));\n","tip":"BFS: queue the start, mark it seen; pop u, append its name, push every neighbour (in adj order) that is not seen, marking it seen when you PUSH it. The graph has a cycle A–B–C."},{"name":"A: only the reachable part","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    printVec(g.bfsOrder(\"E\"));\n    printVec(g.bfsOrder(\"C\"));\n","tip":"Only the reachable part comes out, in BFS order; a cycle must not bring a vertex back twice."},{"name":"A: directed","code":"    Graph g(true);\n    g.addEdge(\"A\", \"B\", 1); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"B\", \"D\", 1); g.addEdge(\"C\", \"D\", 1); g.addEdge(\"D\", \"E\", 1);\n    printVec(g.bfsOrder(\"A\"));\n    printVec(g.bfsOrder(\"D\"));\n","tip":"Directed: follow out-edges only."},{"name":"A: missing start","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    try { printVec(g.bfsOrder(\"Z\")); } catch (NoSuchItemException &) { cout << \"NoSuchItemException\" << endl; }\n    printVec(g.bfsOrder(\"B\"));\n","tip":"A missing start throws (idOf does that); BFS from another start must still work in the same graph."},{"name":"B: hops","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    cout << g.hops(\"A\", \"B\") << \" \" << g.hops(\"A\", \"D\") << \" \" << g.hops(\"D\", \"C\") << \" \" << g.hops(\"B\", \"B\") << endl;\n","tip":"hops = BFS level: dist[start] = 0 and dist[v] = dist[u] + 1 when v is first seen. 0 when from == to."},{"name":"B: unreachable = -1","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    cout << g.hops(\"A\", \"F\") << \" \" << g.hops(\"E\", \"F\") << endl;\n","tip":"Unreachable → -1 (dist stays -1)."},{"name":"B: directed","code":"    Graph g(true);\n    g.addEdge(\"A\", \"B\", 1); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"B\", \"D\", 1); g.addEdge(\"C\", \"D\", 1); g.addEdge(\"D\", \"E\", 1);\n    cout << g.hops(\"A\", \"E\") << \" \" << g.hops(\"E\", \"A\") << \" \" << g.hops(\"C\", \"E\") << endl;\n","tip":"Directed: hops follow the arrows, so the way back can be -1."},{"name":"B: missing name throws","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    try { cout << g.hops(\"A\", \"Q\") << endl; } catch (NoSuchItemException &) { cout << \"NoSuchItemException\" << endl; }\n","tip":"A missing name throws NoSuchItemException (let idOf throw)."},{"name":"C: Asti → Ulus","code":"    MetroMap m = ankara();\n    printVec(m.route(\"Asti\", \"Ulus\"));\n","tip":"route: BFS from from, remember parent[v] = u when v is first seen, then walk back from to and REVERSE, so the list starts at from."},{"name":"C: Koru → Dikimevi","code":"    MetroMap m = ankara();\n    printVec(m.route(\"Koru\", \"Dikimevi\"));\n    printVec(m.route(\"Kolej\", \"Kolej\"));\n    printVec(m.route(\"Kolej\", \"Atlantis\"));\n","tip":"route(a, a) is just [a]. An unknown station → empty vector."},{"name":"C: unknown station","code":"    MetroMap m = ankara();\n    printVec(m.route(\"Asti\", \"Esenboga\"));\n    printVec(m.route(\"Esenboga\", \"Asti\"));\n    printVec(m.route(\"Ulus\", \"Maltepe\"));\n    m.addConnection(\"Esenboga\", \"Pursaklar\", 20);\n    printVec(m.route(\"Ulus\", \"Esenboga\"));\n","tip":"Unknown station (either end) → empty vector; reachable stations still give the full route."},{"name":"C: no route","code":"    MetroMap m = ankara();\n    m.addConnection(\"Esenboga\", \"Pursaklar\", 20);\n    printVec(m.route(\"Kizilay\", \"Pursaklar\"));\n    printVec(m.route(\"Pursaklar\", \"Esenboga\"));\n","tip":"No route → empty vector (not just the target)."}],"parts":[{"t":"Part A — Graph::bfsOrder","w":30,"tests":[0,1,2,3]},{"t":"Part B — Graph::hops","w":30,"tests":[4,5,6,7]},{"t":"Part C — MetroMap::route","w":40,"tests":[8,9,10,11]}],"files":[{"name":"HashTable.h","locked":true,"src":"#ifndef HASH_TABLE_H\n#define HASH_TABLE_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n\n#include \"NoSuchItemException.h\"\n\n// Open addressing with LINEAR probing and lazy deletion.\nenum EntryState { EMPTY, ACTIVE, DELETED };\n\ntemplate <class K, class V>\nstruct HashEntry {\n    K key;\n    V value;\n    EntryState state;\n\n    HashEntry() : key(), value(), state(EMPTY) {}\n};\n\n// hash of a key, BEFORE \"% capacity\"\ninline unsigned int hashOf(int key) {\n    return key < 0 ? (unsigned int)(-key) : (unsigned int)key;\n}\n\ninline unsigned int hashOf(const std::string &key) {\n    unsigned int h = 0;\n    for (size_t i = 0; i < key.length(); i++)\n        h = 37 * h + key[i];\n    return h;\n}\n\ntemplate <class K, class V>\nclass HashTable {\npublic:\n    HashTable(int capacity = 11);\n\n    bool put(const K &key, const V &value);   // insert, or update the value; true if the key is new\n    bool contains(const K &key) const;\n    V &get(const K &key);                     // NoSuchItemException if missing\n    const V &get(const K &key) const;\n    bool remove(const K &key);                // lazy: the slot becomes DELETED\n\n    int size() const;                         // number of ACTIVE entries\n    int capacity() const;\n    std::vector<K> keys() const;              // keys in slot order (index 0, 1, 2, ...)\n    void print() const;                       // one line per slot\n\nprivate:\n    std::vector<HashEntry<K, V> > table;\n    int count;                                // ACTIVE slots\n    int used;                                 // ACTIVE + DELETED slots (they both lengthen probes)\n\n    int home(const K &key) const;             // hashOf(key) % capacity\n    int findSlot(const K &key) const;         // slot holding key, or -1\n    void rehash();                            // capacity -> nextPrime(2 * capacity), re-insert ACTIVE entries\n    static bool isPrime(int n);\n    static int nextPrime(int n);\n};\n\ntemplate <class K, class V>\nHashTable<K, V>::HashTable(int capacity) {\n    table.resize(nextPrime(capacity < 2 ? 2 : capacity));\n    count = 0;\n    used = 0;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::home(const K &key) const {\n    return (int)(hashOf(key) % (unsigned int)table.size());\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::findSlot(const K &key) const {\n    int m = (int)table.size();\n    int i = home(key);\n    for (int probes = 0; probes < m; probes++) {\n        if (table[i].state == EMPTY) return -1;                       // an EMPTY slot ends the search\n        if (table[i].state == ACTIVE && table[i].key == key) return i; // DELETED: keep going\n        i = (i + 1) % m;\n    }\n    return -1;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::put(const K &key, const V &value) {\n    int at = findSlot(key);\n    if (at != -1) {\n        table[at].value = value;\n        return false;\n    }\n    if (2 * (used + 1) > (int)table.size()) rehash();               // keep load (with DELETED) <= 0.5\n    int m = (int)table.size();\n    int i = home(key);\n    while (table[i].state == ACTIVE) i = (i + 1) % m;               // first EMPTY or DELETED slot\n    if (table[i].state == EMPTY) used++;\n    table[i].key = key;\n    table[i].value = value;\n    table[i].state = ACTIVE;\n    count++;\n    return true;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::contains(const K &key) const {\n    return findSlot(key) != -1;\n}\n\ntemplate <class K, class V>\nV &HashTable<K, V>::get(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nconst V &HashTable<K, V>::get(const K &key) const {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::remove(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) return false;\n    table[at].state = DELETED;\n    count--;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::size() const {\n    return count;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::capacity() const {\n    return (int)table.size();\n}\n\ntemplate <class K, class V>\nstd::vector<K> HashTable<K, V>::keys() const {\n    std::vector<K> out;\n    for (size_t i = 0; i < table.size(); i++)\n        if (table[i].state == ACTIVE) out.push_back(table[i].key);\n    return out;\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::print() const {\n    for (size_t i = 0; i < table.size(); i++) {\n        std::cout << \"[\" << i << \"] \";\n        if (table[i].state == ACTIVE) std::cout << table[i].key << \":\" << table[i].value;\n        else if (table[i].state == DELETED) std::cout << \"X\";\n        else std::cout << \"-\";\n        std::cout << std::endl;\n    }\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::rehash() {\n    std::vector<HashEntry<K, V> > old = table;\n    table.clear();\n    table.resize(nextPrime(2 * (int)old.size()));\n    count = 0;\n    used = 0;\n    for (size_t i = 0; i < old.size(); i++)\n        if (old[i].state == ACTIVE) put(old[i].key, old[i].value);  // re-insert: every home slot changes\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::isPrime(int n) {\n    if (n < 2) return false;\n    for (int d = 2; d * d <= n; d++)\n        if (n % d == 0) return false;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::nextPrime(int n) {\n    while (!isPrime(n)) n++;\n    return n;\n}\n\n#endif // HASH_TABLE_H\n"},{"name":"Graph.h","locked":true,"src":"#ifndef GRAPH_H\n#define GRAPH_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n#include <queue>\n#include <stack>\n#include <climits>\n\n#include \"HashTable.h\"\n#include \"NoSuchItemException.h\"\n\nstruct Edge {\n    int to;        // id of the other end\n    int weight;\n\n    Edge(int t, int w) : to(t), weight(w) {}\n};\n\n// Vertices have names; inside the graph each vertex is an id 0, 1, 2, ... (the order they were added).\nclass Graph {\npublic:\n    Graph(bool directed = false);\n\n    int addVertex(const std::string &name);                              // new id, or the existing id\n    void addEdge(const std::string &from, const std::string &to, int weight);   // adds missing vertices;\n                                                                         // undirected: stored in both lists\n    bool hasVertex(const std::string &name) const;\n    int idOf(const std::string &name) const;                             // NoSuchItemException if missing\n    const std::string &nameOf(int id) const;\n    int vertexCount() const;\n    int edgeCount() const;                                               // an undirected edge counts once\n    bool isDirected() const;\n    const std::vector<Edge> &neighbors(int id) const;                    // out-edges of id, in insertion order\n    int weightOf(const std::string &from, const std::string &to) const;  // -1 if there is no such edge\n    std::vector<std::string> bfsOrder(const std::string &start) const;  // names in BFS order from start\n    int hops(const std::string &from, const std::string &to) const;   // Part B\n    void print() const;\n\nprivate:\n    bool directed;\n    HashTable<std::string, int> ids;          // name -> id\n    std::vector<std::string> names;           // id -> name\n    std::vector<std::vector<Edge> > adj;      // id -> out-edges\n    int numEdges;\n};\n\n#endif // GRAPH_H\n"},{"name":"Graph.cpp","starter":"#include \"Graph.h\"\n\nGraph::Graph(bool directed) {\n    this->directed = directed;\n    numEdges = 0;\n}\n\nint Graph::addVertex(const std::string &name) {\n    if (ids.contains(name)) return ids.get(name);\n    int id = (int)names.size();\n    ids.put(name, id);\n    names.push_back(name);\n    adj.push_back(std::vector<Edge>());\n    return id;\n}\n\nvoid Graph::addEdge(const std::string &from, const std::string &to, int weight) {\n    int u = addVertex(from);\n    int v = addVertex(to);\n    adj[u].push_back(Edge(v, weight));\n    if (!directed && u != v) adj[v].push_back(Edge(u, weight));\n    numEdges++;\n}\n\nbool Graph::hasVertex(const std::string &name) const {\n    return ids.contains(name);\n}\n\nint Graph::idOf(const std::string &name) const {\n    return ids.get(name);\n}\n\nconst std::string &Graph::nameOf(int id) const {\n    return names[id];\n}\n\nint Graph::vertexCount() const {\n    return (int)names.size();\n}\n\nint Graph::edgeCount() const {\n    return numEdges;\n}\n\nbool Graph::isDirected() const {\n    return directed;\n}\n\nconst std::vector<Edge> &Graph::neighbors(int id) const {\n    return adj[id];\n}\n\nint Graph::weightOf(const std::string &from, const std::string &to) const {\n    if (!hasVertex(from) || !hasVertex(to)) return -1;\n    int u = idOf(from), v = idOf(to);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (adj[u][i].to == v) return adj[u][i].weight;\n    return -1;\n}\n\nstd::vector<std::string> Graph::bfsOrder(const std::string &start) const {\n    /* TODO Part A */\n    return std::vector<std::string>();\n}\n\nvoid Graph::print() const {\n    for (size_t u = 0; u < names.size(); u++) {\n        std::cout << names[u] << \":\";\n        for (size_t i = 0; i < adj[u].size(); i++)\n            std::cout << \" \" << names[adj[u][i].to] << \"(\" << adj[u][i].weight << \")\";\n        std::cout << std::endl;\n    }\n}\n\n// ======================= TODO =======================\n\nint Graph::hops(const std::string &from, const std::string &to) const {\n    /* TODO Part B */\n    return -1;\n}\n","solution":"#include \"Graph.h\"\n\nGraph::Graph(bool directed) {\n    this->directed = directed;\n    numEdges = 0;\n}\n\nint Graph::addVertex(const std::string &name) {\n    if (ids.contains(name)) return ids.get(name);\n    int id = (int)names.size();\n    ids.put(name, id);\n    names.push_back(name);\n    adj.push_back(std::vector<Edge>());\n    return id;\n}\n\nvoid Graph::addEdge(const std::string &from, const std::string &to, int weight) {\n    int u = addVertex(from);\n    int v = addVertex(to);\n    adj[u].push_back(Edge(v, weight));\n    if (!directed && u != v) adj[v].push_back(Edge(u, weight));\n    numEdges++;\n}\n\nbool Graph::hasVertex(const std::string &name) const {\n    return ids.contains(name);\n}\n\nint Graph::idOf(const std::string &name) const {\n    return ids.get(name);\n}\n\nconst std::string &Graph::nameOf(int id) const {\n    return names[id];\n}\n\nint Graph::vertexCount() const {\n    return (int)names.size();\n}\n\nint Graph::edgeCount() const {\n    return numEdges;\n}\n\nbool Graph::isDirected() const {\n    return directed;\n}\n\nconst std::vector<Edge> &Graph::neighbors(int id) const {\n    return adj[id];\n}\n\nint Graph::weightOf(const std::string &from, const std::string &to) const {\n    if (!hasVertex(from) || !hasVertex(to)) return -1;\n    int u = idOf(from), v = idOf(to);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (adj[u][i].to == v) return adj[u][i].weight;\n    return -1;\n}\n\nstd::vector<std::string> Graph::bfsOrder(const std::string &start) const {\n    std::vector<std::string> order;\n    int s = idOf(start);\n    std::vector<bool> seen(names.size(), false);\n    std::queue<int> q;\n    q.push(s);\n    seen[s] = true;\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        order.push_back(names[u]);\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (!seen[v]) {\n                seen[v] = true;\n                q.push(v);\n            }\n        }\n    }\n    return order;\n}\n\nvoid Graph::print() const {\n    for (size_t u = 0; u < names.size(); u++) {\n        std::cout << names[u] << \":\";\n        for (size_t i = 0; i < adj[u].size(); i++)\n            std::cout << \" \" << names[adj[u][i].to] << \"(\" << adj[u][i].weight << \")\";\n        std::cout << std::endl;\n    }\n}\n\n// ======================= TODO =======================\n\nint Graph::hops(const std::string &from, const std::string &to) const {\n    int s = idOf(from), t = idOf(to);          // throws for a missing name\n    std::vector<int> dist(names.size(), -1);\n    std::queue<int> q;\n    dist[s] = 0;\n    q.push(s);\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        if (u == t) return dist[u];\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (dist[v] == -1) {\n                dist[v] = dist[u] + 1;\n                q.push(v);\n            }\n        }\n    }\n    return -1;\n}\n"},{"name":"MetroMap.h","locked":true,"src":"#ifndef METRO_MAP_H\n#define METRO_MAP_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// A metro network: stations joined by two-way connections; the weight is the travel time in minutes.\nclass MetroMap {\npublic:\n    MetroMap();\n\n    void addConnection(const std::string &a, const std::string &b, int minutes);\n    bool hasStation(const std::string &name) const;\n    int stationCount() const;\n    std::vector<std::string> route(const std::string &from, const std::string &to) const;   // Part C\n    void print() const;\n\nprivate:\n    Graph net;    // undirected\n};\n\n#endif // METRO_MAP_H\n"},{"name":"MetroMap.cpp","starter":"#include \"MetroMap.h\"\n#include <queue>\n#include <algorithm>\n\nMetroMap::MetroMap() : net(false) {\n}\n\nvoid MetroMap::addConnection(const std::string &a, const std::string &b, int minutes) {\n    net.addEdge(a, b, minutes);\n}\n\nbool MetroMap::hasStation(const std::string &name) const {\n    return net.hasVertex(name);\n}\n\nint MetroMap::stationCount() const {\n    return net.vertexCount();\n}\n\nvoid MetroMap::print() const {\n    net.print();\n}\n\n// ======================= TODO =======================\n\nstd::vector<std::string> MetroMap::route(const std::string &from, const std::string &to) const {\n    /* TODO Part C */\n    return std::vector<std::string>();\n}\n","solution":"#include \"MetroMap.h\"\n#include <queue>\n#include <algorithm>\n\nMetroMap::MetroMap() : net(false) {\n}\n\nvoid MetroMap::addConnection(const std::string &a, const std::string &b, int minutes) {\n    net.addEdge(a, b, minutes);\n}\n\nbool MetroMap::hasStation(const std::string &name) const {\n    return net.hasVertex(name);\n}\n\nint MetroMap::stationCount() const {\n    return net.vertexCount();\n}\n\nvoid MetroMap::print() const {\n    net.print();\n}\n\n// ======================= TODO =======================\n\nstd::vector<std::string> MetroMap::route(const std::string &from, const std::string &to) const {\n    std::vector<std::string> path;\n    if (!net.hasVertex(from) || !net.hasVertex(to)) return path;\n    int s = net.idOf(from), t = net.idOf(to);\n    std::vector<int> parent(net.vertexCount(), -2);   // -2 = not seen yet\n    std::queue<int> q;\n    parent[s] = -1;\n    q.push(s);\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        const std::vector<Edge> &out = net.neighbors(u);\n        for (size_t i = 0; i < out.size(); i++) {\n            int v = out[i].to;\n            if (parent[v] == -2) {\n                parent[v] = u;\n                q.push(v);\n            }\n        }\n    }\n    if (parent[t] == -2) return path;               // unreachable\n    for (int v = t; v != -1; v = parent[v]) path.push_back(net.nameOf(v));\n    std::reverse(path.begin(), path.end());\n    return path;\n}\n"},{"name":"CoursePlan.h","locked":true,"src":"#ifndef COURSE_PLAN_H\n#define COURSE_PLAN_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// Course prerequisites: an edge  pre -> course  means \"pre must be taken before course\".\nclass CoursePlan {\npublic:\n    CoursePlan();\n\n    void addCourse(const std::string &course);\n    void addPrerequisite(const std::string &pre, const std::string &course);\n    bool hasCourse(const std::string &course) const;\n    int courseCount() const;\n    void print() const;\n\nprivate:\n    Graph deps;   // directed\n};\n\n#endif // COURSE_PLAN_H\n"},{"name":"CoursePlan.cpp","locked":true,"src":"#include \"CoursePlan.h\"\n\nCoursePlan::CoursePlan() : deps(true) {\n}\n\nvoid CoursePlan::addCourse(const std::string &course) {\n    deps.addVertex(course);\n}\n\nvoid CoursePlan::addPrerequisite(const std::string &pre, const std::string &course) {\n    deps.addEdge(pre, course, 1);\n}\n\nbool CoursePlan::hasCourse(const std::string &course) const {\n    return deps.hasVertex(course);\n}\n\nint CoursePlan::courseCount() const {\n    return deps.vertexCount();\n}\n\nvoid CoursePlan::print() const {\n    deps.print();\n}\n"},{"name":"NoSuchItemException.h","locked":true,"src":"#ifndef NO_SUCH_ITEM_EXCEPTION_H\n#define NO_SUCH_ITEM_EXCEPTION_H\n\n#include <exception>\n\nclass NoSuchItemException : public std::exception {\npublic:\n    const char *what() const throw() { return \"No such item\"; }\n};\n\n#endif\n"},{"name":"proj_test.h","locked":true,"src":"#ifndef PROJ_TEST_H\n#define PROJ_TEST_H\n// Used by the tests (read-only).\n#include <iostream>\n#include <vector>\n#include <string>\n#include \"HashTable.h\"\n#include \"Graph.h\"\n#include \"MetroMap.h\"\n#include \"CoursePlan.h\"\nusing namespace std;\n\ntemplate <class X>\nvoid printVec(const vector<X> &v) {\n    cout << \"[\";\n    for (size_t i = 0; i < v.size(); i++) cout << (i ? \" \" : \"\") << v[i];\n    cout << \"]\" << endl;\n}\n\n// A small piece of the Ankara rail network (minutes between neighbouring stations).\nMetroMap ankara() {\n    MetroMap m;\n    m.addConnection(\"Kizilay\", \"Sihhiye\", 2);      // M1\n    m.addConnection(\"Sihhiye\", \"Ulus\", 3);\n    m.addConnection(\"Ulus\", \"Akkopru\", 4);\n    m.addConnection(\"Akkopru\", \"Batikent\", 6);\n    m.addConnection(\"Kizilay\", \"Necatibey\", 2);    // M2\n    m.addConnection(\"Necatibey\", \"Bilkent\", 7);\n    m.addConnection(\"Bilkent\", \"Koru\", 5);\n    m.addConnection(\"Asti\", \"Emek\", 3);            // Ankaray\n    m.addConnection(\"Emek\", \"Besevler\", 4);\n    m.addConnection(\"Besevler\", \"Maltepe\", 3);\n    m.addConnection(\"Maltepe\", \"Kizilay\", 3);\n    m.addConnection(\"Kizilay\", \"Kolej\", 2);\n    m.addConnection(\"Kolej\", \"Dikimevi\", 4);\n    m.addConnection(\"Besevler\", \"Sihhiye\", 5);     // a walking link: makes a cycle\n    return m;\n}\n\n// Prerequisites: pre -> course.\nCoursePlan samplePlan() {\n    CoursePlan c;\n    c.addPrerequisite(\"PROG101\", \"PROG102\");\n    c.addPrerequisite(\"PROG102\", \"DATA201\");\n    c.addPrerequisite(\"CALC101\", \"DISC202\");\n    c.addPrerequisite(\"DATA201\", \"ALGO301\");\n    c.addPrerequisite(\"DISC202\", \"ALGO301\");\n    c.addPrerequisite(\"DATA201\", \"DBMS351\");\n    c.addPrerequisite(\"ALGO301\", \"GRAF477\");\n    c.addCourse(\"PHYS105\");\n    return c;\n}\n#endif\n"}],"myTest":"#include \"proj_test.h\"\n\nint main()\n{\n    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    printVec(g.bfsOrder(\"A\"));\n    return 0;\n}\n"});
Q({"id":"proj-components","fam":"proj-warm","lab":3,"type":"app","support":"none","stepLimit":400000,"maxTrace":6000,"title":"W5 · DFS: dfsOrder → componentCount → sameNetwork","target":["dfsOrder","dfs","componentCount","sameNetwork","largestNetwork"],"desc":"<p>Two classic questions about connected components: <i>how many are there</i> and <i>are two vertices in the same one</i>. <i>Later parts may use earlier ones: do them in order.</i></p><p class=\"bugtask\"><b>The given project</b> (read it first): <b>HashTable&lt;K,V&gt;</b> — open addressing, linear probing, slots are <code>EMPTY</code> / <code>ACTIVE</code> / <code>DELETED</code> → <b>Graph</b> — vertices have names, inside they are ids 0, 1, 2…; <code>HashTable&lt;string,int&gt; ids</code> maps name → id, <code>vector&lt;vector&lt;Edge&gt;&gt; adj</code> holds the out-edges → <b>MetroMap</b> (only <code>Graph net</code>, undirected, weight = minutes) and <b>CoursePlan</b> (only <code>Graph deps</code>, directed: pre → course). Each layer uses only the PUBLIC functions of the layer below. You may add helper functions as free functions in a .cpp file.</p><p><b>Part A</b> <code>dfsOrder(start)</code>: names in DFS order — visit u, then for each neighbor in <code>adj</code> order that is not seen yet, recurse. Write the recursion in the private helper <code>dfs(u, seen, order)</code>.</p><p><b>Part B</b> <code>int componentCount() const</code> (undirected graphs): go through every id 0..n−1; an id that is still not seen starts a new component — count it and run <code>dfs</code> from it to mark its whole island.</p><p><b>Part C</b> <code>bool MetroMap::sameNetwork(a, b) const</code>: true if both stations exist and b can be reached from a. <code>int largestNetwork() const</code>: the number of stations in the biggest connected part (0 for an empty map). Use the given <code>net.bfsOrder(name)</code>: it returns everything reachable.</p>","hints":["A: dfs: mark u, push its name, then for each edge (u → v): if (!seen[v]) dfs(v, seen, order).\nB: count how many times the outer loop finds an unseen id.","B skeleton:\nvector<bool> seen(names.size(), false); vector<string> ignore; int c = 0;\nfor (u = 0 .. n-1) if (!seen[u]) { c++; dfs(u, seen, ignore); }\nreturn c;\nC: bfsOrder(a) is the list of everything reachable from a.","A: seen[u] = true; order.push_back(names[u]); for (size_t i = 0; i < adj[u].size(); i++) if (!seen[adj[u][i].to]) dfs(adj[u][i].to, seen, order);\nC: largest: for every id, n = net.bfsOrder(net.nameOf(id)).size(); keep the max."],"tests":[{"name":"A: small graph","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    printVec(g.dfsOrder(\"A\"));\n    printVec(g.dfsOrder(\"D\"));\n","tip":"DFS: mark u seen, append it, then recurse into each neighbour in adj order that is not seen yet."},{"name":"A: DFS ≠ BFS","code":"    Graph g;\n    g.addEdge(\"1\", \"2\", 1); g.addEdge(\"1\", \"3\", 1); g.addEdge(\"2\", \"4\", 1); g.addEdge(\"3\", \"5\", 1); g.addEdge(\"4\", \"5\", 1);\n    printVec(g.dfsOrder(\"1\"));\n    printVec(g.bfsOrder(\"1\"));\n","tip":"DFS goes deep first; BFS goes level by level, so the orders differ."},{"name":"A: directed","code":"    Graph g(true);\n    g.addEdge(\"A\", \"B\", 1); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"B\", \"D\", 1); g.addEdge(\"C\", \"D\", 1); g.addEdge(\"D\", \"E\", 1);\n    printVec(g.dfsOrder(\"A\"));\n    printVec(g.dfsOrder(\"C\"));\n","tip":"Directed: follow out-edges only."},{"name":"A: one vertex / other island","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    g.addVertex(\"Z\");\n    printVec(g.dfsOrder(\"Z\"));\n    printVec(g.dfsOrder(\"F\"));\n","tip":"A vertex without edges gives just [itself]; another island gives only its own vertices."},{"name":"B: two islands","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    cout << g.componentCount();\n    g.addVertex(\"Z\");\n    cout << g.componentCount() << endl;\n","tip":"componentCount: go through ids 0..n-1; each id still not seen starts a new component (count it, run dfs from it). A lone vertex is a component too."},{"name":"B: lone vertices count","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    g.addVertex(\"X\"); g.addVertex(\"Y\");\n    cout << g.componentCount() << endl;\n    g.addEdge(\"X\", \"A\", 1);\n    cout << g.componentCount() << endl;\n","tip":"Lone vertices count as components; joining one with an edge lowers the count."},{"name":"B: empty graph","code":"    Graph g;\n    cout << g.componentCount();\n    g.addVertex(\"x\");\n    cout << g.componentCount() << endl;\n","tip":"An empty graph has 0 components; one vertex makes 1."},{"name":"B: a chain of 30","code":"    Graph g;\n    for (int i = 0; i < 30; i++) g.addEdge(to_string(i), to_string(i + 1), 1);\n    g.addVertex(\"lone\");\n    cout << g.componentCount() << \" \" << g.vertexCount() << endl;\n","tip":"A long chain (and a lone vertex) — recursion depth 31 is fine as long as each vertex is visited once."},{"name":"C: sameNetwork","code":"    MetroMap m = ankara();\n    m.addConnection(\"Esenboga\", \"Pursaklar\", 20);\n    cout << m.sameNetwork(\"Asti\", \"Koru\") << m.sameNetwork(\"Koru\", \"Pursaklar\") << m.sameNetwork(\"Pursaklar\", \"Esenboga\") << endl;\n    cout << m.sameNetwork(\"Atlantis\", \"Atlantis\") << \" \" << m.largestNetwork() << endl;\n","tip":"sameNetwork: true if both exist and b is reachable from a (net.bfsOrder(a) contains b). An unknown station → false, even compared with itself."},{"name":"C: unknown station","code":"    MetroMap m = ankara();\n    cout << m.sameNetwork(\"Asti\", \"Nowhere\") << m.sameNetwork(\"Nowhere\", \"Nowhere\") << m.sameNetwork(\"Ulus\", \"Kolej\") << endl;\n","tip":"Unknown station → false, also sameNetwork(x, x) for an unknown x."},{"name":"C: largestNetwork","code":"    MetroMap m = ankara();\n    m.addConnection(\"Esenboga\", \"Pursaklar\", 20);\n    cout << m.largestNetwork() << endl;\n    MetroMap e;\n    cout << e.largestNetwork() << endl;\n","tip":"largestNetwork: the size of the biggest connected part (count with bfsOrder from each station), 0 for an empty map."},{"name":"C: three small networks","code":"    MetroMap m;\n    m.addConnection(\"a\", \"b\", 1); m.addConnection(\"c\", \"d\", 1); m.addConnection(\"d\", \"e\", 1); m.addConnection(\"e\", \"h\", 1); m.addConnection(\"f\", \"g\", 1);\n    cout << m.largestNetwork() << m.sameNetwork(\"c\", \"h\") << m.sameNetwork(\"a\", \"g\") << m.sameNetwork(\"z\", \"z\") << endl;\n","tip":"The biggest part is a chain c–d–e–h (4 stations), not the station with the most neighbours."}],"parts":[{"t":"Part A — Graph::dfsOrder (recursive)","w":30,"tests":[0,1,2,3]},{"t":"Part B — Graph::componentCount","w":30,"tests":[4,5,6,7]},{"t":"Part C — MetroMap::sameNetwork / largestNetwork","w":40,"tests":[8,9,10,11]}],"files":[{"name":"HashTable.h","locked":true,"src":"#ifndef HASH_TABLE_H\n#define HASH_TABLE_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n\n#include \"NoSuchItemException.h\"\n\n// Open addressing with LINEAR probing and lazy deletion.\nenum EntryState { EMPTY, ACTIVE, DELETED };\n\ntemplate <class K, class V>\nstruct HashEntry {\n    K key;\n    V value;\n    EntryState state;\n\n    HashEntry() : key(), value(), state(EMPTY) {}\n};\n\n// hash of a key, BEFORE \"% capacity\"\ninline unsigned int hashOf(int key) {\n    return key < 0 ? (unsigned int)(-key) : (unsigned int)key;\n}\n\ninline unsigned int hashOf(const std::string &key) {\n    unsigned int h = 0;\n    for (size_t i = 0; i < key.length(); i++)\n        h = 37 * h + key[i];\n    return h;\n}\n\ntemplate <class K, class V>\nclass HashTable {\npublic:\n    HashTable(int capacity = 11);\n\n    bool put(const K &key, const V &value);   // insert, or update the value; true if the key is new\n    bool contains(const K &key) const;\n    V &get(const K &key);                     // NoSuchItemException if missing\n    const V &get(const K &key) const;\n    bool remove(const K &key);                // lazy: the slot becomes DELETED\n\n    int size() const;                         // number of ACTIVE entries\n    int capacity() const;\n    std::vector<K> keys() const;              // keys in slot order (index 0, 1, 2, ...)\n    void print() const;                       // one line per slot\n\nprivate:\n    std::vector<HashEntry<K, V> > table;\n    int count;                                // ACTIVE slots\n    int used;                                 // ACTIVE + DELETED slots (they both lengthen probes)\n\n    int home(const K &key) const;             // hashOf(key) % capacity\n    int findSlot(const K &key) const;         // slot holding key, or -1\n    void rehash();                            // capacity -> nextPrime(2 * capacity), re-insert ACTIVE entries\n    static bool isPrime(int n);\n    static int nextPrime(int n);\n};\n\ntemplate <class K, class V>\nHashTable<K, V>::HashTable(int capacity) {\n    table.resize(nextPrime(capacity < 2 ? 2 : capacity));\n    count = 0;\n    used = 0;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::home(const K &key) const {\n    return (int)(hashOf(key) % (unsigned int)table.size());\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::findSlot(const K &key) const {\n    int m = (int)table.size();\n    int i = home(key);\n    for (int probes = 0; probes < m; probes++) {\n        if (table[i].state == EMPTY) return -1;                       // an EMPTY slot ends the search\n        if (table[i].state == ACTIVE && table[i].key == key) return i; // DELETED: keep going\n        i = (i + 1) % m;\n    }\n    return -1;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::put(const K &key, const V &value) {\n    int at = findSlot(key);\n    if (at != -1) {\n        table[at].value = value;\n        return false;\n    }\n    if (2 * (used + 1) > (int)table.size()) rehash();               // keep load (with DELETED) <= 0.5\n    int m = (int)table.size();\n    int i = home(key);\n    while (table[i].state == ACTIVE) i = (i + 1) % m;               // first EMPTY or DELETED slot\n    if (table[i].state == EMPTY) used++;\n    table[i].key = key;\n    table[i].value = value;\n    table[i].state = ACTIVE;\n    count++;\n    return true;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::contains(const K &key) const {\n    return findSlot(key) != -1;\n}\n\ntemplate <class K, class V>\nV &HashTable<K, V>::get(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nconst V &HashTable<K, V>::get(const K &key) const {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::remove(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) return false;\n    table[at].state = DELETED;\n    count--;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::size() const {\n    return count;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::capacity() const {\n    return (int)table.size();\n}\n\ntemplate <class K, class V>\nstd::vector<K> HashTable<K, V>::keys() const {\n    std::vector<K> out;\n    for (size_t i = 0; i < table.size(); i++)\n        if (table[i].state == ACTIVE) out.push_back(table[i].key);\n    return out;\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::print() const {\n    for (size_t i = 0; i < table.size(); i++) {\n        std::cout << \"[\" << i << \"] \";\n        if (table[i].state == ACTIVE) std::cout << table[i].key << \":\" << table[i].value;\n        else if (table[i].state == DELETED) std::cout << \"X\";\n        else std::cout << \"-\";\n        std::cout << std::endl;\n    }\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::rehash() {\n    std::vector<HashEntry<K, V> > old = table;\n    table.clear();\n    table.resize(nextPrime(2 * (int)old.size()));\n    count = 0;\n    used = 0;\n    for (size_t i = 0; i < old.size(); i++)\n        if (old[i].state == ACTIVE) put(old[i].key, old[i].value);  // re-insert: every home slot changes\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::isPrime(int n) {\n    if (n < 2) return false;\n    for (int d = 2; d * d <= n; d++)\n        if (n % d == 0) return false;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::nextPrime(int n) {\n    while (!isPrime(n)) n++;\n    return n;\n}\n\n#endif // HASH_TABLE_H\n"},{"name":"Graph.h","locked":true,"src":"#ifndef GRAPH_H\n#define GRAPH_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n#include <queue>\n#include <stack>\n#include <climits>\n\n#include \"HashTable.h\"\n#include \"NoSuchItemException.h\"\n\nstruct Edge {\n    int to;        // id of the other end\n    int weight;\n\n    Edge(int t, int w) : to(t), weight(w) {}\n};\n\n// Vertices have names; inside the graph each vertex is an id 0, 1, 2, ... (the order they were added).\nclass Graph {\npublic:\n    Graph(bool directed = false);\n\n    int addVertex(const std::string &name);                              // new id, or the existing id\n    void addEdge(const std::string &from, const std::string &to, int weight);   // adds missing vertices;\n                                                                         // undirected: stored in both lists\n    bool hasVertex(const std::string &name) const;\n    int idOf(const std::string &name) const;                             // NoSuchItemException if missing\n    const std::string &nameOf(int id) const;\n    int vertexCount() const;\n    int edgeCount() const;                                               // an undirected edge counts once\n    bool isDirected() const;\n    const std::vector<Edge> &neighbors(int id) const;                    // out-edges of id, in insertion order\n    int weightOf(const std::string &from, const std::string &to) const;  // -1 if there is no such edge\n    std::vector<std::string> bfsOrder(const std::string &start) const;  // names in BFS order from start\n    std::vector<std::string> dfsOrder(const std::string &start) const;   // Part A\n    int componentCount() const;                                        // Part B\n    void print() const;\n\nprivate:\n    bool directed;\n    HashTable<std::string, int> ids;          // name -> id\n    std::vector<std::string> names;           // id -> name\n    std::vector<std::vector<Edge> > adj;      // id -> out-edges\n    int numEdges;\n    void dfs(int u, std::vector<bool> &seen, std::vector<std::string> &order) const;\n};\n\n#endif // GRAPH_H\n"},{"name":"Graph.cpp","starter":"#include \"Graph.h\"\n\nGraph::Graph(bool directed) {\n    this->directed = directed;\n    numEdges = 0;\n}\n\nint Graph::addVertex(const std::string &name) {\n    if (ids.contains(name)) return ids.get(name);\n    int id = (int)names.size();\n    ids.put(name, id);\n    names.push_back(name);\n    adj.push_back(std::vector<Edge>());\n    return id;\n}\n\nvoid Graph::addEdge(const std::string &from, const std::string &to, int weight) {\n    int u = addVertex(from);\n    int v = addVertex(to);\n    adj[u].push_back(Edge(v, weight));\n    if (!directed && u != v) adj[v].push_back(Edge(u, weight));\n    numEdges++;\n}\n\nbool Graph::hasVertex(const std::string &name) const {\n    return ids.contains(name);\n}\n\nint Graph::idOf(const std::string &name) const {\n    return ids.get(name);\n}\n\nconst std::string &Graph::nameOf(int id) const {\n    return names[id];\n}\n\nint Graph::vertexCount() const {\n    return (int)names.size();\n}\n\nint Graph::edgeCount() const {\n    return numEdges;\n}\n\nbool Graph::isDirected() const {\n    return directed;\n}\n\nconst std::vector<Edge> &Graph::neighbors(int id) const {\n    return adj[id];\n}\n\nint Graph::weightOf(const std::string &from, const std::string &to) const {\n    if (!hasVertex(from) || !hasVertex(to)) return -1;\n    int u = idOf(from), v = idOf(to);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (adj[u][i].to == v) return adj[u][i].weight;\n    return -1;\n}\n\nstd::vector<std::string> Graph::bfsOrder(const std::string &start) const {\n    std::vector<std::string> order;\n    int s = idOf(start);\n    std::vector<bool> seen(names.size(), false);\n    std::queue<int> q;\n    q.push(s);\n    seen[s] = true;\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        order.push_back(names[u]);\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (!seen[v]) {\n                seen[v] = true;\n                q.push(v);\n            }\n        }\n    }\n    return order;\n}\n\nvoid Graph::print() const {\n    for (size_t u = 0; u < names.size(); u++) {\n        std::cout << names[u] << \":\";\n        for (size_t i = 0; i < adj[u].size(); i++)\n            std::cout << \" \" << names[adj[u][i].to] << \"(\" << adj[u][i].weight << \")\";\n        std::cout << std::endl;\n    }\n}\n\n// ======================= TODO =======================\n\nstd::vector<std::string> Graph::dfsOrder(const std::string &start) const {\n    /* TODO Part A */\n    return std::vector<std::string>();\n}\n\nvoid Graph::dfs(int u, std::vector<bool> &seen, std::vector<std::string> &order) const {\n    /* TODO Part A (recursive helper) */\n}\n\nint Graph::componentCount() const {\n    /* TODO Part B */\n    return 0;\n}\n","solution":"#include \"Graph.h\"\n\nGraph::Graph(bool directed) {\n    this->directed = directed;\n    numEdges = 0;\n}\n\nint Graph::addVertex(const std::string &name) {\n    if (ids.contains(name)) return ids.get(name);\n    int id = (int)names.size();\n    ids.put(name, id);\n    names.push_back(name);\n    adj.push_back(std::vector<Edge>());\n    return id;\n}\n\nvoid Graph::addEdge(const std::string &from, const std::string &to, int weight) {\n    int u = addVertex(from);\n    int v = addVertex(to);\n    adj[u].push_back(Edge(v, weight));\n    if (!directed && u != v) adj[v].push_back(Edge(u, weight));\n    numEdges++;\n}\n\nbool Graph::hasVertex(const std::string &name) const {\n    return ids.contains(name);\n}\n\nint Graph::idOf(const std::string &name) const {\n    return ids.get(name);\n}\n\nconst std::string &Graph::nameOf(int id) const {\n    return names[id];\n}\n\nint Graph::vertexCount() const {\n    return (int)names.size();\n}\n\nint Graph::edgeCount() const {\n    return numEdges;\n}\n\nbool Graph::isDirected() const {\n    return directed;\n}\n\nconst std::vector<Edge> &Graph::neighbors(int id) const {\n    return adj[id];\n}\n\nint Graph::weightOf(const std::string &from, const std::string &to) const {\n    if (!hasVertex(from) || !hasVertex(to)) return -1;\n    int u = idOf(from), v = idOf(to);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (adj[u][i].to == v) return adj[u][i].weight;\n    return -1;\n}\n\nstd::vector<std::string> Graph::bfsOrder(const std::string &start) const {\n    std::vector<std::string> order;\n    int s = idOf(start);\n    std::vector<bool> seen(names.size(), false);\n    std::queue<int> q;\n    q.push(s);\n    seen[s] = true;\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        order.push_back(names[u]);\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (!seen[v]) {\n                seen[v] = true;\n                q.push(v);\n            }\n        }\n    }\n    return order;\n}\n\nvoid Graph::print() const {\n    for (size_t u = 0; u < names.size(); u++) {\n        std::cout << names[u] << \":\";\n        for (size_t i = 0; i < adj[u].size(); i++)\n            std::cout << \" \" << names[adj[u][i].to] << \"(\" << adj[u][i].weight << \")\";\n        std::cout << std::endl;\n    }\n}\n\n// ======================= TODO =======================\n\nstd::vector<std::string> Graph::dfsOrder(const std::string &start) const {\n    std::vector<std::string> order;\n    std::vector<bool> seen(names.size(), false);\n    dfs(idOf(start), seen, order);\n    return order;\n}\n\nvoid Graph::dfs(int u, std::vector<bool> &seen, std::vector<std::string> &order) const {\n    seen[u] = true;\n    order.push_back(names[u]);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (!seen[adj[u][i].to]) dfs(adj[u][i].to, seen, order);\n}\n\nint Graph::componentCount() const {\n    std::vector<bool> seen(names.size(), false);\n    std::vector<std::string> ignore;\n    int c = 0;\n    for (size_t u = 0; u < names.size(); u++)\n        if (!seen[u]) {\n            c++;                       // a new island starts here\n            dfs((int)u, seen, ignore);\n        }\n    return c;\n}\n"},{"name":"MetroMap.h","locked":true,"src":"#ifndef METRO_MAP_H\n#define METRO_MAP_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// A metro network: stations joined by two-way connections; the weight is the travel time in minutes.\nclass MetroMap {\npublic:\n    MetroMap();\n\n    void addConnection(const std::string &a, const std::string &b, int minutes);\n    bool hasStation(const std::string &name) const;\n    int stationCount() const;\n    bool sameNetwork(const std::string &a, const std::string &b) const;   // Part C\n    int largestNetwork() const;                                            // Part C\n    void print() const;\n\nprivate:\n    Graph net;    // undirected\n};\n\n#endif // METRO_MAP_H\n"},{"name":"MetroMap.cpp","starter":"#include \"MetroMap.h\"\n\nMetroMap::MetroMap() : net(false) {\n}\n\nvoid MetroMap::addConnection(const std::string &a, const std::string &b, int minutes) {\n    net.addEdge(a, b, minutes);\n}\n\nbool MetroMap::hasStation(const std::string &name) const {\n    return net.hasVertex(name);\n}\n\nint MetroMap::stationCount() const {\n    return net.vertexCount();\n}\n\nvoid MetroMap::print() const {\n    net.print();\n}\n\n// ======================= TODO =======================\n\nbool MetroMap::sameNetwork(const std::string &a, const std::string &b) const {\n    /* TODO Part C */\n    return false;\n}\n\nint MetroMap::largestNetwork() const {\n    /* TODO Part C */\n    return 0;\n}\n","solution":"#include \"MetroMap.h\"\n\nMetroMap::MetroMap() : net(false) {\n}\n\nvoid MetroMap::addConnection(const std::string &a, const std::string &b, int minutes) {\n    net.addEdge(a, b, minutes);\n}\n\nbool MetroMap::hasStation(const std::string &name) const {\n    return net.hasVertex(name);\n}\n\nint MetroMap::stationCount() const {\n    return net.vertexCount();\n}\n\nvoid MetroMap::print() const {\n    net.print();\n}\n\n// ======================= TODO =======================\n\nbool MetroMap::sameNetwork(const std::string &a, const std::string &b) const {\n    if (!net.hasVertex(a) || !net.hasVertex(b)) return false;\n    std::vector<std::string> r = net.bfsOrder(a);     // everything reachable from a\n    for (size_t i = 0; i < r.size(); i++)\n        if (r[i] == b) return true;\n    return false;\n}\n\nint MetroMap::largestNetwork() const {\n    int best = 0;\n    for (int id = 0; id < net.vertexCount(); id++) {\n        int n = (int)net.bfsOrder(net.nameOf(id)).size();\n        if (n > best) best = n;\n    }\n    return best;\n}\n"},{"name":"CoursePlan.h","locked":true,"src":"#ifndef COURSE_PLAN_H\n#define COURSE_PLAN_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// Course prerequisites: an edge  pre -> course  means \"pre must be taken before course\".\nclass CoursePlan {\npublic:\n    CoursePlan();\n\n    void addCourse(const std::string &course);\n    void addPrerequisite(const std::string &pre, const std::string &course);\n    bool hasCourse(const std::string &course) const;\n    int courseCount() const;\n    void print() const;\n\nprivate:\n    Graph deps;   // directed\n};\n\n#endif // COURSE_PLAN_H\n"},{"name":"CoursePlan.cpp","locked":true,"src":"#include \"CoursePlan.h\"\n\nCoursePlan::CoursePlan() : deps(true) {\n}\n\nvoid CoursePlan::addCourse(const std::string &course) {\n    deps.addVertex(course);\n}\n\nvoid CoursePlan::addPrerequisite(const std::string &pre, const std::string &course) {\n    deps.addEdge(pre, course, 1);\n}\n\nbool CoursePlan::hasCourse(const std::string &course) const {\n    return deps.hasVertex(course);\n}\n\nint CoursePlan::courseCount() const {\n    return deps.vertexCount();\n}\n\nvoid CoursePlan::print() const {\n    deps.print();\n}\n"},{"name":"NoSuchItemException.h","locked":true,"src":"#ifndef NO_SUCH_ITEM_EXCEPTION_H\n#define NO_SUCH_ITEM_EXCEPTION_H\n\n#include <exception>\n\nclass NoSuchItemException : public std::exception {\npublic:\n    const char *what() const throw() { return \"No such item\"; }\n};\n\n#endif\n"},{"name":"proj_test.h","locked":true,"src":"#ifndef PROJ_TEST_H\n#define PROJ_TEST_H\n// Used by the tests (read-only).\n#include <iostream>\n#include <vector>\n#include <string>\n#include \"HashTable.h\"\n#include \"Graph.h\"\n#include \"MetroMap.h\"\n#include \"CoursePlan.h\"\nusing namespace std;\n\ntemplate <class X>\nvoid printVec(const vector<X> &v) {\n    cout << \"[\";\n    for (size_t i = 0; i < v.size(); i++) cout << (i ? \" \" : \"\") << v[i];\n    cout << \"]\" << endl;\n}\n\n// A small piece of the Ankara rail network (minutes between neighbouring stations).\nMetroMap ankara() {\n    MetroMap m;\n    m.addConnection(\"Kizilay\", \"Sihhiye\", 2);      // M1\n    m.addConnection(\"Sihhiye\", \"Ulus\", 3);\n    m.addConnection(\"Ulus\", \"Akkopru\", 4);\n    m.addConnection(\"Akkopru\", \"Batikent\", 6);\n    m.addConnection(\"Kizilay\", \"Necatibey\", 2);    // M2\n    m.addConnection(\"Necatibey\", \"Bilkent\", 7);\n    m.addConnection(\"Bilkent\", \"Koru\", 5);\n    m.addConnection(\"Asti\", \"Emek\", 3);            // Ankaray\n    m.addConnection(\"Emek\", \"Besevler\", 4);\n    m.addConnection(\"Besevler\", \"Maltepe\", 3);\n    m.addConnection(\"Maltepe\", \"Kizilay\", 3);\n    m.addConnection(\"Kizilay\", \"Kolej\", 2);\n    m.addConnection(\"Kolej\", \"Dikimevi\", 4);\n    m.addConnection(\"Besevler\", \"Sihhiye\", 5);     // a walking link: makes a cycle\n    return m;\n}\n\n// Prerequisites: pre -> course.\nCoursePlan samplePlan() {\n    CoursePlan c;\n    c.addPrerequisite(\"PROG101\", \"PROG102\");\n    c.addPrerequisite(\"PROG102\", \"DATA201\");\n    c.addPrerequisite(\"CALC101\", \"DISC202\");\n    c.addPrerequisite(\"DATA201\", \"ALGO301\");\n    c.addPrerequisite(\"DISC202\", \"ALGO301\");\n    c.addPrerequisite(\"DATA201\", \"DBMS351\");\n    c.addPrerequisite(\"ALGO301\", \"GRAF477\");\n    c.addCourse(\"PHYS105\");\n    return c;\n}\n#endif\n"}],"myTest":"#include \"proj_test.h\"\n\nint main()\n{\n    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    printVec(g.dfsOrder(\"A\"));\n    cout << g.componentCount() << endl;\n    return 0;\n}\n"});
Q({"id":"proj-dijkstra","fam":"proj-warm","lab":3,"type":"app","support":"none","stepLimit":400000,"maxTrace":6000,"title":"W6 · Weights: nearestNeighbor → Dijkstra → multi-stop trip","target":["nearestNeighbor","shortestDistance","travelTime"],"desc":"<p><a href=\"#\" data-learn=\"g:3\">📘 Learn → Graphs → Dijkstra</a> fills the distance table with you. <i>Later parts may use earlier ones: do them in order.</i></p><p class=\"bugtask\"><b>The given project</b> (read it first): <b>HashTable&lt;K,V&gt;</b> — open addressing, linear probing, slots are <code>EMPTY</code> / <code>ACTIVE</code> / <code>DELETED</code> → <b>Graph</b> — vertices have names, inside they are ids 0, 1, 2…; <code>HashTable&lt;string,int&gt; ids</code> maps name → id, <code>vector&lt;vector&lt;Edge&gt;&gt; adj</code> holds the out-edges → <b>MetroMap</b> (only <code>Graph net</code>, undirected, weight = minutes) and <b>CoursePlan</b> (only <code>Graph deps</code>, directed: pre → course). Each layer uses only the PUBLIC functions of the layer below. You may add helper functions as free functions in a .cpp file.</p><p><b>Part A</b> <code>std::string nearestNeighbor(const std::string &amp;v) const</code>: the neighbor reached by the lightest out-edge of v (first one in <code>adj</code> order on a tie), <code>\"\"</code> if v has no edges. Missing v → idOf throws.</p><p><b>Part B</b> <code>int shortestDistance(from, to) const</code>: the smallest total weight of a path (weights are ≥ 0) — <b>Dijkstra</b>. −1 if unreachable, a missing name throws. Simple version is fine: <code>dist[]</code> = INT_MAX, <code>done[]</code> = false, dist[s] = 0; repeat: pick the unfinished vertex with the smallest finite dist, finish it, relax its edges (<code>dist[u] + w &lt; dist[v]</code>). <code>std::priority_queue</code> also works.</p><p><b>Part C</b> <code>int MetroMap::travelTime(const std::vector&lt;std::string&gt; &amp;stops) const</code>: the minutes of a trip that visits the stops in this order, each leg as fast as possible. −1 if a stop is unknown or a leg is impossible; 0 for fewer than 2 stops.</p>","hints":["A: loop over adj[u] and keep the index of the smallest weight (use < so the first one wins ties).\nB: two vectors: dist (INT_MAX) and done (false).","B skeleton:\ndist[s] = 0;\nfor (int round = 0; round < n; round++) {\n    int u = -1;\n    for (v = 0 .. n-1) if (!done[v] && dist[v] != INT_MAX && (u == -1 || dist[v] < dist[u])) u = v;\n    if (u == -1) break;\n    done[u] = true;\n    for (each edge u → v with weight w) if (dist[u] + w < dist[v]) dist[v] = dist[u] + w;\n}\nC: check every stop with net.hasVertex first, then add net.shortestDistance of each consecutive pair.","B end: return dist[t] == INT_MAX ? -1 : dist[t];\nC: for (size_t i = 0; i + 1 < stops.size(); i++) { int leg = net.shortestDistance(stops[i], stops[i + 1]); if (leg == -1) return -1; total += leg; }"],"tests":[{"name":"A: lightest edge","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3); g.addEdge(\"B\", \"G\", 2);\n    cout << g.nearestNeighbor(\"A\") << \" \" << g.nearestNeighbor(\"B\") << \" \" << g.nearestNeighbor(\"D\") << endl;\n","tip":"nearestNeighbor: the lightest out-edge of v; on a tie keep the FIRST one in adj order (compare with <, not <=)."},{"name":"A: tie → first in the list","code":"    Graph g;\n    g.addEdge(\"x\", \"p\", 3); g.addEdge(\"x\", \"q\", 3); g.addEdge(\"x\", \"r\", 5);\n    cout << g.nearestNeighbor(\"x\") << endl;\n","tip":"Tie → the first edge in the list wins (use <)."},{"name":"A: no edges","code":"    Graph g;\n    g.addVertex(\"lonely\");\n    cout << \"[\" << g.nearestNeighbor(\"lonely\") << \"]\" << endl;\n    try { cout << g.nearestNeighbor(\"ghost\") << endl; } catch (NoSuchItemException &) { cout << \"NoSuchItemException\" << endl; }\n","tip":"No edges → \"\" ; a missing name → idOf throws."},{"name":"A: directed out-edges","code":"    Graph g(true);\n    g.addEdge(\"a\", \"b\", 9); g.addEdge(\"c\", \"a\", 1); g.addEdge(\"a\", \"d\", 4); g.addEdge(\"a\", \"e\", 4);\n    cout << g.nearestNeighbor(\"a\") << \" [\" << g.nearestNeighbor(\"b\") << \"]\" << endl;\n","tip":"Directed: only out-edges count; ties keep the first one (<)."},{"name":"B: the detour is shorter","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    cout << g.shortestDistance(\"A\", \"B\") << \" \" << g.shortestDistance(\"A\", \"D\") << \" \" << g.shortestDistance(\"D\", \"C\") << endl;\n","tip":"Dijkstra: the detour A–C–B (1 + 2) beats the direct edge A–B (4). Pick the unfinished vertex with the smallest finite dist each round and relax ALL its edges."},{"name":"B: same vertex, unreachable","code":"    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    cout << g.shortestDistance(\"B\", \"A\") << \" \" << g.shortestDistance(\"C\", \"C\") << \" \" << g.shortestDistance(\"A\", \"F\") << endl;\n    try { cout << g.shortestDistance(\"A\", \"Q\") << endl; } catch (NoSuchItemException &) { cout << \"NoSuchItemException\" << endl; }\n","tip":"from == to → 0; unreachable → -1 (not INT_MAX); a missing name throws. Here the cheaper way to A goes through C, so you must pick the CLOSEST unfinished vertex each round."},{"name":"B: directed","code":"    Graph g(true);\n    g.addEdge(\"s\", \"a\", 7); g.addEdge(\"s\", \"b\", 2); g.addEdge(\"b\", \"a\", 3); g.addEdge(\"a\", \"t\", 1); g.addEdge(\"b\", \"t\", 9);\n    cout << g.shortestDistance(\"s\", \"t\") << \" \" << g.shortestDistance(\"t\", \"s\") << \" \" << g.shortestDistance(\"s\", \"a\") << endl;\n","tip":"Directed: follow the arrows; t → s is -1."},{"name":"B: Ankara stations","code":"    Graph g;\n    g.addEdge(\"Kizilay\", \"Sihhiye\", 2); g.addEdge(\"Sihhiye\", \"Ulus\", 3); g.addEdge(\"Kizilay\", \"Maltepe\", 3);\n    g.addEdge(\"Maltepe\", \"Besevler\", 3); g.addEdge(\"Besevler\", \"Sihhiye\", 5); g.addEdge(\"Besevler\", \"Emek\", 4);\n    cout << g.shortestDistance(\"Emek\", \"Ulus\") << \" \" << g.shortestDistance(\"Maltepe\", \"Sihhiye\") << endl;\n    cout << g.shortestDistance(\"Ulus\", \"Emek\") << \" \" << g.shortestDistance(\"Ulus\", \"Maltepe\") << endl;\n","tip":"Several detours: keep picking the closest unfinished vertex and relaxing its edges until none is left."},{"name":"C: two stops","code":"    MetroMap m = ankara();\n    vector<string> s;\n    s.push_back(\"Asti\"); s.push_back(\"Ulus\");\n    cout << m.travelTime(s) << endl;\n","tip":"travelTime: the sum of shortestDistance over consecutive stops."},{"name":"C: a tour","code":"    MetroMap m = ankara();\n    vector<string> s;\n    string w[] = { \"Batikent\", \"Kizilay\", \"Bilkent\", \"Kolej\" };\n    for (int i = 0; i < 4; i++) s.push_back(w[i]);\n    cout << m.travelTime(s) << endl;\n    vector<string> b;\n    b.push_back(\"Kolej\"); b.push_back(\"Mars\"); b.push_back(\"Kizilay\");\n    cout << m.travelTime(b) << endl;\n","tip":"A tour: add up each leg. An unknown stop anywhere → -1."},{"name":"C: unknown stop or no route","code":"    MetroMap m = ankara();\n    vector<string> s;\n    s.push_back(\"Asti\"); s.push_back(\"Mars\");\n    cout << m.travelTime(s) << endl;\n    m.addConnection(\"Esenboga\", \"Pursaklar\", 20);\n    vector<string> t;\n    t.push_back(\"Kizilay\"); t.push_back(\"Esenboga\");\n    cout << m.travelTime(t) << endl;\n    vector<string> u;\n    u.push_back(\"Ulus\"); u.push_back(\"Kizilay\");\n    cout << m.travelTime(u) << endl;\n    vector<string> v;\n    v.push_back(\"Ulus\"); v.push_back(\"Kizilay\"); v.push_back(\"Esenboga\");\n    cout << m.travelTime(v) << endl;\n","tip":"Any unknown stop or impossible leg makes the whole trip -1, even after some good legs (do not add -1 to the sum)."},{"name":"C: 0 or 1 stop","code":"    MetroMap m = ankara();\n    vector<string> s;\n    cout << m.travelTime(s);\n    s.push_back(\"Ulus\");\n    cout << m.travelTime(s) << endl;\n    m.addConnection(\"Esenboga\", \"Pursaklar\", 20);\n    vector<string> w;\n    w.push_back(\"Asti\"); w.push_back(\"Emek\"); w.push_back(\"Pursaklar\");\n    cout << m.travelTime(w) << endl;\n","tip":"Fewer than 2 stops → 0. A leg that is impossible after a good leg still makes the trip -1."}],"parts":[{"t":"Part A — Graph::nearestNeighbor","w":30,"tests":[0,1,2,3]},{"t":"Part B — Graph::shortestDistance (Dijkstra)","w":30,"tests":[4,5,6,7]},{"t":"Part C — MetroMap::travelTime","w":40,"tests":[8,9,10,11]}],"files":[{"name":"HashTable.h","locked":true,"src":"#ifndef HASH_TABLE_H\n#define HASH_TABLE_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n\n#include \"NoSuchItemException.h\"\n\n// Open addressing with LINEAR probing and lazy deletion.\nenum EntryState { EMPTY, ACTIVE, DELETED };\n\ntemplate <class K, class V>\nstruct HashEntry {\n    K key;\n    V value;\n    EntryState state;\n\n    HashEntry() : key(), value(), state(EMPTY) {}\n};\n\n// hash of a key, BEFORE \"% capacity\"\ninline unsigned int hashOf(int key) {\n    return key < 0 ? (unsigned int)(-key) : (unsigned int)key;\n}\n\ninline unsigned int hashOf(const std::string &key) {\n    unsigned int h = 0;\n    for (size_t i = 0; i < key.length(); i++)\n        h = 37 * h + key[i];\n    return h;\n}\n\ntemplate <class K, class V>\nclass HashTable {\npublic:\n    HashTable(int capacity = 11);\n\n    bool put(const K &key, const V &value);   // insert, or update the value; true if the key is new\n    bool contains(const K &key) const;\n    V &get(const K &key);                     // NoSuchItemException if missing\n    const V &get(const K &key) const;\n    bool remove(const K &key);                // lazy: the slot becomes DELETED\n\n    int size() const;                         // number of ACTIVE entries\n    int capacity() const;\n    std::vector<K> keys() const;              // keys in slot order (index 0, 1, 2, ...)\n    void print() const;                       // one line per slot\n\nprivate:\n    std::vector<HashEntry<K, V> > table;\n    int count;                                // ACTIVE slots\n    int used;                                 // ACTIVE + DELETED slots (they both lengthen probes)\n\n    int home(const K &key) const;             // hashOf(key) % capacity\n    int findSlot(const K &key) const;         // slot holding key, or -1\n    void rehash();                            // capacity -> nextPrime(2 * capacity), re-insert ACTIVE entries\n    static bool isPrime(int n);\n    static int nextPrime(int n);\n};\n\ntemplate <class K, class V>\nHashTable<K, V>::HashTable(int capacity) {\n    table.resize(nextPrime(capacity < 2 ? 2 : capacity));\n    count = 0;\n    used = 0;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::home(const K &key) const {\n    return (int)(hashOf(key) % (unsigned int)table.size());\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::findSlot(const K &key) const {\n    int m = (int)table.size();\n    int i = home(key);\n    for (int probes = 0; probes < m; probes++) {\n        if (table[i].state == EMPTY) return -1;                       // an EMPTY slot ends the search\n        if (table[i].state == ACTIVE && table[i].key == key) return i; // DELETED: keep going\n        i = (i + 1) % m;\n    }\n    return -1;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::put(const K &key, const V &value) {\n    int at = findSlot(key);\n    if (at != -1) {\n        table[at].value = value;\n        return false;\n    }\n    if (2 * (used + 1) > (int)table.size()) rehash();               // keep load (with DELETED) <= 0.5\n    int m = (int)table.size();\n    int i = home(key);\n    while (table[i].state == ACTIVE) i = (i + 1) % m;               // first EMPTY or DELETED slot\n    if (table[i].state == EMPTY) used++;\n    table[i].key = key;\n    table[i].value = value;\n    table[i].state = ACTIVE;\n    count++;\n    return true;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::contains(const K &key) const {\n    return findSlot(key) != -1;\n}\n\ntemplate <class K, class V>\nV &HashTable<K, V>::get(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nconst V &HashTable<K, V>::get(const K &key) const {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::remove(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) return false;\n    table[at].state = DELETED;\n    count--;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::size() const {\n    return count;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::capacity() const {\n    return (int)table.size();\n}\n\ntemplate <class K, class V>\nstd::vector<K> HashTable<K, V>::keys() const {\n    std::vector<K> out;\n    for (size_t i = 0; i < table.size(); i++)\n        if (table[i].state == ACTIVE) out.push_back(table[i].key);\n    return out;\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::print() const {\n    for (size_t i = 0; i < table.size(); i++) {\n        std::cout << \"[\" << i << \"] \";\n        if (table[i].state == ACTIVE) std::cout << table[i].key << \":\" << table[i].value;\n        else if (table[i].state == DELETED) std::cout << \"X\";\n        else std::cout << \"-\";\n        std::cout << std::endl;\n    }\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::rehash() {\n    std::vector<HashEntry<K, V> > old = table;\n    table.clear();\n    table.resize(nextPrime(2 * (int)old.size()));\n    count = 0;\n    used = 0;\n    for (size_t i = 0; i < old.size(); i++)\n        if (old[i].state == ACTIVE) put(old[i].key, old[i].value);  // re-insert: every home slot changes\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::isPrime(int n) {\n    if (n < 2) return false;\n    for (int d = 2; d * d <= n; d++)\n        if (n % d == 0) return false;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::nextPrime(int n) {\n    while (!isPrime(n)) n++;\n    return n;\n}\n\n#endif // HASH_TABLE_H\n"},{"name":"Graph.h","locked":true,"src":"#ifndef GRAPH_H\n#define GRAPH_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n#include <queue>\n#include <stack>\n#include <climits>\n\n#include \"HashTable.h\"\n#include \"NoSuchItemException.h\"\n\nstruct Edge {\n    int to;        // id of the other end\n    int weight;\n\n    Edge(int t, int w) : to(t), weight(w) {}\n};\n\n// Vertices have names; inside the graph each vertex is an id 0, 1, 2, ... (the order they were added).\nclass Graph {\npublic:\n    Graph(bool directed = false);\n\n    int addVertex(const std::string &name);                              // new id, or the existing id\n    void addEdge(const std::string &from, const std::string &to, int weight);   // adds missing vertices;\n                                                                         // undirected: stored in both lists\n    bool hasVertex(const std::string &name) const;\n    int idOf(const std::string &name) const;                             // NoSuchItemException if missing\n    const std::string &nameOf(int id) const;\n    int vertexCount() const;\n    int edgeCount() const;                                               // an undirected edge counts once\n    bool isDirected() const;\n    const std::vector<Edge> &neighbors(int id) const;                    // out-edges of id, in insertion order\n    int weightOf(const std::string &from, const std::string &to) const;  // -1 if there is no such edge\n    std::vector<std::string> bfsOrder(const std::string &start) const;  // names in BFS order from start\n    std::string nearestNeighbor(const std::string &v) const;                // Part A\n    int shortestDistance(const std::string &from, const std::string &to) const;   // Part B\n    void print() const;\n\nprivate:\n    bool directed;\n    HashTable<std::string, int> ids;          // name -> id\n    std::vector<std::string> names;           // id -> name\n    std::vector<std::vector<Edge> > adj;      // id -> out-edges\n    int numEdges;\n};\n\n#endif // GRAPH_H\n"},{"name":"Graph.cpp","starter":"#include \"Graph.h\"\n\nGraph::Graph(bool directed) {\n    this->directed = directed;\n    numEdges = 0;\n}\n\nint Graph::addVertex(const std::string &name) {\n    if (ids.contains(name)) return ids.get(name);\n    int id = (int)names.size();\n    ids.put(name, id);\n    names.push_back(name);\n    adj.push_back(std::vector<Edge>());\n    return id;\n}\n\nvoid Graph::addEdge(const std::string &from, const std::string &to, int weight) {\n    int u = addVertex(from);\n    int v = addVertex(to);\n    adj[u].push_back(Edge(v, weight));\n    if (!directed && u != v) adj[v].push_back(Edge(u, weight));\n    numEdges++;\n}\n\nbool Graph::hasVertex(const std::string &name) const {\n    return ids.contains(name);\n}\n\nint Graph::idOf(const std::string &name) const {\n    return ids.get(name);\n}\n\nconst std::string &Graph::nameOf(int id) const {\n    return names[id];\n}\n\nint Graph::vertexCount() const {\n    return (int)names.size();\n}\n\nint Graph::edgeCount() const {\n    return numEdges;\n}\n\nbool Graph::isDirected() const {\n    return directed;\n}\n\nconst std::vector<Edge> &Graph::neighbors(int id) const {\n    return adj[id];\n}\n\nint Graph::weightOf(const std::string &from, const std::string &to) const {\n    if (!hasVertex(from) || !hasVertex(to)) return -1;\n    int u = idOf(from), v = idOf(to);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (adj[u][i].to == v) return adj[u][i].weight;\n    return -1;\n}\n\nstd::vector<std::string> Graph::bfsOrder(const std::string &start) const {\n    std::vector<std::string> order;\n    int s = idOf(start);\n    std::vector<bool> seen(names.size(), false);\n    std::queue<int> q;\n    q.push(s);\n    seen[s] = true;\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        order.push_back(names[u]);\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (!seen[v]) {\n                seen[v] = true;\n                q.push(v);\n            }\n        }\n    }\n    return order;\n}\n\nvoid Graph::print() const {\n    for (size_t u = 0; u < names.size(); u++) {\n        std::cout << names[u] << \":\";\n        for (size_t i = 0; i < adj[u].size(); i++)\n            std::cout << \" \" << names[adj[u][i].to] << \"(\" << adj[u][i].weight << \")\";\n        std::cout << std::endl;\n    }\n}\n\n// ======================= TODO =======================\n\nstd::string Graph::nearestNeighbor(const std::string &v) const {\n    /* TODO Part A */\n    return \"\";\n}\n\nint Graph::shortestDistance(const std::string &from, const std::string &to) const {\n    /* TODO Part B */\n    return -1;\n}\n","solution":"#include \"Graph.h\"\n\nGraph::Graph(bool directed) {\n    this->directed = directed;\n    numEdges = 0;\n}\n\nint Graph::addVertex(const std::string &name) {\n    if (ids.contains(name)) return ids.get(name);\n    int id = (int)names.size();\n    ids.put(name, id);\n    names.push_back(name);\n    adj.push_back(std::vector<Edge>());\n    return id;\n}\n\nvoid Graph::addEdge(const std::string &from, const std::string &to, int weight) {\n    int u = addVertex(from);\n    int v = addVertex(to);\n    adj[u].push_back(Edge(v, weight));\n    if (!directed && u != v) adj[v].push_back(Edge(u, weight));\n    numEdges++;\n}\n\nbool Graph::hasVertex(const std::string &name) const {\n    return ids.contains(name);\n}\n\nint Graph::idOf(const std::string &name) const {\n    return ids.get(name);\n}\n\nconst std::string &Graph::nameOf(int id) const {\n    return names[id];\n}\n\nint Graph::vertexCount() const {\n    return (int)names.size();\n}\n\nint Graph::edgeCount() const {\n    return numEdges;\n}\n\nbool Graph::isDirected() const {\n    return directed;\n}\n\nconst std::vector<Edge> &Graph::neighbors(int id) const {\n    return adj[id];\n}\n\nint Graph::weightOf(const std::string &from, const std::string &to) const {\n    if (!hasVertex(from) || !hasVertex(to)) return -1;\n    int u = idOf(from), v = idOf(to);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (adj[u][i].to == v) return adj[u][i].weight;\n    return -1;\n}\n\nstd::vector<std::string> Graph::bfsOrder(const std::string &start) const {\n    std::vector<std::string> order;\n    int s = idOf(start);\n    std::vector<bool> seen(names.size(), false);\n    std::queue<int> q;\n    q.push(s);\n    seen[s] = true;\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        order.push_back(names[u]);\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (!seen[v]) {\n                seen[v] = true;\n                q.push(v);\n            }\n        }\n    }\n    return order;\n}\n\nvoid Graph::print() const {\n    for (size_t u = 0; u < names.size(); u++) {\n        std::cout << names[u] << \":\";\n        for (size_t i = 0; i < adj[u].size(); i++)\n            std::cout << \" \" << names[adj[u][i].to] << \"(\" << adj[u][i].weight << \")\";\n        std::cout << std::endl;\n    }\n}\n\n// ======================= TODO =======================\n\nstd::string Graph::nearestNeighbor(const std::string &v) const {\n    int u = idOf(v);\n    int best = -1;\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (best == -1 || adj[u][i].weight < adj[u][best].weight) best = (int)i;   // strict <: the first one wins a tie\n    return best == -1 ? \"\" : names[adj[u][best].to];\n}\n\nint Graph::shortestDistance(const std::string &from, const std::string &to) const {\n    int s = idOf(from), t = idOf(to);\n    int n = (int)names.size();\n    std::vector<int> dist(n, INT_MAX);\n    std::vector<bool> done(n, false);\n    dist[s] = 0;\n    for (int round = 0; round < n; round++) {\n        int u = -1;                                   // the closest vertex not finished yet\n        for (int v = 0; v < n; v++)\n            if (!done[v] && dist[v] != INT_MAX && (u == -1 || dist[v] < dist[u])) u = v;\n        if (u == -1) break;                           // the rest is unreachable\n        done[u] = true;\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to, w = adj[u][i].weight;\n            if (!done[v] && dist[u] + w < dist[v]) dist[v] = dist[u] + w;   // relax\n        }\n    }\n    return dist[t] == INT_MAX ? -1 : dist[t];\n}\n"},{"name":"MetroMap.h","locked":true,"src":"#ifndef METRO_MAP_H\n#define METRO_MAP_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// A metro network: stations joined by two-way connections; the weight is the travel time in minutes.\nclass MetroMap {\npublic:\n    MetroMap();\n\n    void addConnection(const std::string &a, const std::string &b, int minutes);\n    bool hasStation(const std::string &name) const;\n    int stationCount() const;\n    int travelTime(const std::vector<std::string> &stops) const;   // Part C\n    void print() const;\n\nprivate:\n    Graph net;    // undirected\n};\n\n#endif // METRO_MAP_H\n"},{"name":"MetroMap.cpp","starter":"#include \"MetroMap.h\"\n\nMetroMap::MetroMap() : net(false) {\n}\n\nvoid MetroMap::addConnection(const std::string &a, const std::string &b, int minutes) {\n    net.addEdge(a, b, minutes);\n}\n\nbool MetroMap::hasStation(const std::string &name) const {\n    return net.hasVertex(name);\n}\n\nint MetroMap::stationCount() const {\n    return net.vertexCount();\n}\n\nvoid MetroMap::print() const {\n    net.print();\n}\n\n// ======================= TODO =======================\n\nint MetroMap::travelTime(const std::vector<std::string> &stops) const {\n    /* TODO Part C */\n    return -1;\n}\n","solution":"#include \"MetroMap.h\"\n\nMetroMap::MetroMap() : net(false) {\n}\n\nvoid MetroMap::addConnection(const std::string &a, const std::string &b, int minutes) {\n    net.addEdge(a, b, minutes);\n}\n\nbool MetroMap::hasStation(const std::string &name) const {\n    return net.hasVertex(name);\n}\n\nint MetroMap::stationCount() const {\n    return net.vertexCount();\n}\n\nvoid MetroMap::print() const {\n    net.print();\n}\n\n// ======================= TODO =======================\n\nint MetroMap::travelTime(const std::vector<std::string> &stops) const {\n    for (size_t i = 0; i < stops.size(); i++)\n        if (!net.hasVertex(stops[i])) return -1;\n    int total = 0;\n    for (size_t i = 0; i + 1 < stops.size(); i++) {\n        int leg = net.shortestDistance(stops[i], stops[i + 1]);   // fastest way for this leg\n        if (leg == -1) return -1;\n        total += leg;\n    }\n    return total;\n}\n"},{"name":"CoursePlan.h","locked":true,"src":"#ifndef COURSE_PLAN_H\n#define COURSE_PLAN_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// Course prerequisites: an edge  pre -> course  means \"pre must be taken before course\".\nclass CoursePlan {\npublic:\n    CoursePlan();\n\n    void addCourse(const std::string &course);\n    void addPrerequisite(const std::string &pre, const std::string &course);\n    bool hasCourse(const std::string &course) const;\n    int courseCount() const;\n    void print() const;\n\nprivate:\n    Graph deps;   // directed\n};\n\n#endif // COURSE_PLAN_H\n"},{"name":"CoursePlan.cpp","locked":true,"src":"#include \"CoursePlan.h\"\n\nCoursePlan::CoursePlan() : deps(true) {\n}\n\nvoid CoursePlan::addCourse(const std::string &course) {\n    deps.addVertex(course);\n}\n\nvoid CoursePlan::addPrerequisite(const std::string &pre, const std::string &course) {\n    deps.addEdge(pre, course, 1);\n}\n\nbool CoursePlan::hasCourse(const std::string &course) const {\n    return deps.hasVertex(course);\n}\n\nint CoursePlan::courseCount() const {\n    return deps.vertexCount();\n}\n\nvoid CoursePlan::print() const {\n    deps.print();\n}\n"},{"name":"NoSuchItemException.h","locked":true,"src":"#ifndef NO_SUCH_ITEM_EXCEPTION_H\n#define NO_SUCH_ITEM_EXCEPTION_H\n\n#include <exception>\n\nclass NoSuchItemException : public std::exception {\npublic:\n    const char *what() const throw() { return \"No such item\"; }\n};\n\n#endif\n"},{"name":"proj_test.h","locked":true,"src":"#ifndef PROJ_TEST_H\n#define PROJ_TEST_H\n// Used by the tests (read-only).\n#include <iostream>\n#include <vector>\n#include <string>\n#include \"HashTable.h\"\n#include \"Graph.h\"\n#include \"MetroMap.h\"\n#include \"CoursePlan.h\"\nusing namespace std;\n\ntemplate <class X>\nvoid printVec(const vector<X> &v) {\n    cout << \"[\";\n    for (size_t i = 0; i < v.size(); i++) cout << (i ? \" \" : \"\") << v[i];\n    cout << \"]\" << endl;\n}\n\n// A small piece of the Ankara rail network (minutes between neighbouring stations).\nMetroMap ankara() {\n    MetroMap m;\n    m.addConnection(\"Kizilay\", \"Sihhiye\", 2);      // M1\n    m.addConnection(\"Sihhiye\", \"Ulus\", 3);\n    m.addConnection(\"Ulus\", \"Akkopru\", 4);\n    m.addConnection(\"Akkopru\", \"Batikent\", 6);\n    m.addConnection(\"Kizilay\", \"Necatibey\", 2);    // M2\n    m.addConnection(\"Necatibey\", \"Bilkent\", 7);\n    m.addConnection(\"Bilkent\", \"Koru\", 5);\n    m.addConnection(\"Asti\", \"Emek\", 3);            // Ankaray\n    m.addConnection(\"Emek\", \"Besevler\", 4);\n    m.addConnection(\"Besevler\", \"Maltepe\", 3);\n    m.addConnection(\"Maltepe\", \"Kizilay\", 3);\n    m.addConnection(\"Kizilay\", \"Kolej\", 2);\n    m.addConnection(\"Kolej\", \"Dikimevi\", 4);\n    m.addConnection(\"Besevler\", \"Sihhiye\", 5);     // a walking link: makes a cycle\n    return m;\n}\n\n// Prerequisites: pre -> course.\nCoursePlan samplePlan() {\n    CoursePlan c;\n    c.addPrerequisite(\"PROG101\", \"PROG102\");\n    c.addPrerequisite(\"PROG102\", \"DATA201\");\n    c.addPrerequisite(\"CALC101\", \"DISC202\");\n    c.addPrerequisite(\"DATA201\", \"ALGO301\");\n    c.addPrerequisite(\"DISC202\", \"ALGO301\");\n    c.addPrerequisite(\"DATA201\", \"DBMS351\");\n    c.addPrerequisite(\"ALGO301\", \"GRAF477\");\n    c.addCourse(\"PHYS105\");\n    return c;\n}\n#endif\n"}],"myTest":"#include \"proj_test.h\"\n\nint main()\n{\n    Graph g;\n    g.addEdge(\"A\", \"B\", 4); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"C\", \"B\", 2);\n    g.addEdge(\"B\", \"D\", 5); g.addEdge(\"E\", \"F\", 3);\n    cout << g.shortestDistance(\"A\", \"D\") << endl;\n    return 0;\n}\n"});
Q({"id":"proj-topo","fam":"proj-warm","lab":3,"type":"app","support":"none","stepLimit":400000,"maxTrace":6000,"title":"W7 · Directed: inDegrees → topological order → minSemesters","target":["inDegrees","topologicalOrder","minSemesters"],"desc":"<p><a href=\"#\" data-learn=\"g:4\">📘 Learn → Graphs → Topological sort</a> first. Here the graph is <b>directed</b>: an edge pre → course means \"take pre first\". <i>Later parts may use earlier ones: do them in order.</i></p><p class=\"bugtask\"><b>The given project</b> (read it first): <b>HashTable&lt;K,V&gt;</b> — open addressing, linear probing, slots are <code>EMPTY</code> / <code>ACTIVE</code> / <code>DELETED</code> → <b>Graph</b> — vertices have names, inside they are ids 0, 1, 2…; <code>HashTable&lt;string,int&gt; ids</code> maps name → id, <code>vector&lt;vector&lt;Edge&gt;&gt; adj</code> holds the out-edges → <b>MetroMap</b> (only <code>Graph net</code>, undirected, weight = minutes) and <b>CoursePlan</b> (only <code>Graph deps</code>, directed: pre → course). Each layer uses only the PUBLIC functions of the layer below. You may add helper functions as free functions in a .cpp file.</p><p><b>Part A</b> <code>std::vector&lt;int&gt; inDegrees() const</code>: for every id, how many edges point INTO it.</p><p><b>Part B</b> <code>std::vector&lt;std::string&gt; topologicalOrder() const</code> — <b>Kahn's algorithm</b>: push every id with in-degree 0 into a <code>std::queue</code> in increasing id order; pop u, append its name, and for each edge u → v decrease in[v]; push v when it reaches 0. If fewer than n names came out, there is a cycle: return an empty vector.</p><p><b>Part C</b> <code>int CoursePlan::minSemesters() const</code>: the fewest semesters to finish every course when any number of courses can be taken in one semester but a prerequisite must be in an earlier semester. That is the number of courses on the longest prerequisite chain. −1 if the prerequisites are circular, 0 for no courses. Go through <code>deps.topologicalOrder()</code>: sem[v] = max(sem[v], sem[u] + 1) for each edge u → v.</p>","hints":["A: two nested loops over adj; in[adj[u][i].to]++.\nB: queue of ids; count what you output.","B skeleton:\nvector<int> in = inDegrees(); queue<int> q;\nfor (u = 0 .. n-1) if (in[u] == 0) q.push(u);\nwhile (!q.empty()) { u = front; pop; order.push_back(names[u]); for (each u → v) if (--in[v] == 0) q.push(v); }\nif (order.size() != names.size()) return empty;\nC: vector<int> sem(n, 1); walk the topological order; for each edge u → v: sem[v] = max(sem[v], sem[u] + 1); answer = max sem.","C: for (size_t i = 0; i < order.size(); i++) { int u = deps.idOf(order[i]); best = max(best, sem[u]); for (each edge e of deps.neighbors(u)) if (sem[u] + 1 > sem[e.to]) sem[e.to] = sem[u] + 1; }"],"tests":[{"name":"A: diamond","code":"    Graph g(true);\n    g.addEdge(\"A\", \"B\", 1); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"B\", \"D\", 1); g.addEdge(\"C\", \"D\", 1); g.addEdge(\"D\", \"E\", 1);\n    printVec(g.inDegrees());\n","tip":"inDegrees: for every edge u → v do in[v]++ (count edges pointing INTO each id)."},{"name":"A: courses","code":"    Graph g(true);\n    g.addEdge(\"PROG102\", \"DATA201\", 1); g.addEdge(\"DATA201\", \"ALGO301\", 1); g.addEdge(\"DISC202\", \"ALGO301\", 1); g.addVertex(\"PHYS105\");\n    printVec(g.inDegrees());\n","tip":"A vertex with no edges has in-degree 0."},{"name":"A: undirected counts both ends","code":"    Graph g;\n    g.addEdge(\"a\", \"b\", 1); g.addEdge(\"a\", \"c\", 1);\n    printVec(g.inDegrees());\n","tip":"Undirected edges are stored both ways, so both ends get +1."},{"name":"A: empty / self loop","code":"    Graph e(true);\n    printVec(e.inDegrees());\n    Graph g(true);\n    g.addEdge(\"x\", \"x\", 1); g.addEdge(\"x\", \"y\", 1);\n    printVec(g.inDegrees());\n","tip":"An empty graph gives []; a self loop x → x adds 1 to x."},{"name":"B: diamond","code":"    Graph g(true);\n    g.addEdge(\"A\", \"B\", 1); g.addEdge(\"A\", \"C\", 1); g.addEdge(\"B\", \"D\", 1); g.addEdge(\"C\", \"D\", 1); g.addEdge(\"D\", \"E\", 1);\n    printVec(g.topologicalOrder());\n    Graph c(true);\n    c.addEdge(\"x\", \"p\", 1); c.addEdge(\"p\", \"q\", 1); c.addEdge(\"q\", \"p\", 1);\n    printVec(c.topologicalOrder());\n","tip":"Kahn: push every id with in-degree 0 in increasing id order; pop u, append it, decrease in[v] for each u → v and push v when it reaches 0. A cycle anywhere → empty vector, even if some vertices came out."},{"name":"B: a course chain","code":"    Graph g(true);\n    g.addEdge(\"PROG101\", \"PROG102\", 1); g.addEdge(\"PROG102\", \"DATA201\", 1); g.addEdge(\"CALC101\", \"DISC202\", 1);\n    g.addEdge(\"DATA201\", \"ALGO301\", 1); g.addEdge(\"DISC202\", \"ALGO301\", 1); g.addVertex(\"PHYS105\");\n    printVec(g.topologicalOrder());\n","tip":"Several sources: they enter the queue in id order, and later vertices join as their in-degree hits 0."},{"name":"B: a cycle → empty","code":"    Graph g(true);\n    g.addEdge(\"a\", \"b\", 1); g.addEdge(\"b\", \"c\", 1); g.addEdge(\"c\", \"a\", 1); g.addEdge(\"x\", \"a\", 1);\n    printVec(g.topologicalOrder());\n    cout << g.topologicalOrder().size() << endl;\n    Graph h(true);\n    h.addEdge(\"x\", \"y\", 1);\n    printVec(h.topologicalOrder());\n","tip":"A cycle → empty vector (fewer than n names came out)."},{"name":"B: added in reverse","code":"    Graph g(true);\n    g.addVertex(\"e\"); g.addVertex(\"d\"); g.addVertex(\"c\");\n    g.addEdge(\"c\", \"d\", 1); g.addEdge(\"d\", \"e\", 1); g.addEdge(\"c\", \"e\", 1);\n    printVec(g.topologicalOrder());\n    g.addEdge(\"e\", \"c\", 1); g.addEdge(\"a\", \"c\", 1);\n    printVec(g.topologicalOrder());\n","tip":"Ids follow the insertion order, not the alphabet. A cycle (with a vertex outside it) still → empty vector."},{"name":"C: the sample plan","code":"    CoursePlan c = samplePlan();\n    cout << c.minSemesters() << endl;\n","tip":"minSemesters = the number of courses on the longest chain: go through topologicalOrder and set sem[v] = max(sem[v], sem[u] + 1) for EVERY edge u → v."},{"name":"C: no prerequisites","code":"    CoursePlan c;\n    cout << c.minSemesters();\n    c.addCourse(\"A\"); c.addCourse(\"B\");\n    cout << c.minSemesters() << endl;\n    CoursePlan d;\n    d.addPrerequisite(\"s0\", \"short\"); d.addPrerequisite(\"s0\", \"long1\"); d.addPrerequisite(\"long1\", \"long2\"); d.addPrerequisite(\"long2\", \"long3\");\n    cout << d.minSemesters();\n    d.addPrerequisite(\"long3\", \"s0\");\n    cout << \" \" << d.minSemesters() << endl;\n","tip":"No courses → 0; courses without prerequisites → 1. Take the max over ALL out-edges of a course; circular → -1."},{"name":"C: circular","code":"    CoursePlan c = samplePlan();\n    c.addPrerequisite(\"GRAF477\", \"PROG102\");\n    cout << c.minSemesters() << endl;\n","tip":"Circular prerequisites → -1."},{"name":"C: the long chain wins","code":"    CoursePlan c;\n    c.addPrerequisite(\"a\", \"z\"); c.addPrerequisite(\"b\", \"c\"); c.addPrerequisite(\"c\", \"d\"); c.addPrerequisite(\"d\", \"z\"); c.addPrerequisite(\"z\", \"end\");\n    cout << c.minSemesters() << endl;\n    c.addPrerequisite(\"end\", \"b\");\n    cout << c.minSemesters() << endl;\n","tip":"The long chain decides, not the number of courses; adding a cycle makes it -1."}],"parts":[{"t":"Part A — Graph::inDegrees","w":30,"tests":[0,1,2,3]},{"t":"Part B — Graph::topologicalOrder (Kahn)","w":30,"tests":[4,5,6,7]},{"t":"Part C — CoursePlan::minSemesters","w":40,"tests":[8,9,10,11]}],"files":[{"name":"HashTable.h","locked":true,"src":"#ifndef HASH_TABLE_H\n#define HASH_TABLE_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n\n#include \"NoSuchItemException.h\"\n\n// Open addressing with LINEAR probing and lazy deletion.\nenum EntryState { EMPTY, ACTIVE, DELETED };\n\ntemplate <class K, class V>\nstruct HashEntry {\n    K key;\n    V value;\n    EntryState state;\n\n    HashEntry() : key(), value(), state(EMPTY) {}\n};\n\n// hash of a key, BEFORE \"% capacity\"\ninline unsigned int hashOf(int key) {\n    return key < 0 ? (unsigned int)(-key) : (unsigned int)key;\n}\n\ninline unsigned int hashOf(const std::string &key) {\n    unsigned int h = 0;\n    for (size_t i = 0; i < key.length(); i++)\n        h = 37 * h + key[i];\n    return h;\n}\n\ntemplate <class K, class V>\nclass HashTable {\npublic:\n    HashTable(int capacity = 11);\n\n    bool put(const K &key, const V &value);   // insert, or update the value; true if the key is new\n    bool contains(const K &key) const;\n    V &get(const K &key);                     // NoSuchItemException if missing\n    const V &get(const K &key) const;\n    bool remove(const K &key);                // lazy: the slot becomes DELETED\n\n    int size() const;                         // number of ACTIVE entries\n    int capacity() const;\n    std::vector<K> keys() const;              // keys in slot order (index 0, 1, 2, ...)\n    void print() const;                       // one line per slot\n\nprivate:\n    std::vector<HashEntry<K, V> > table;\n    int count;                                // ACTIVE slots\n    int used;                                 // ACTIVE + DELETED slots (they both lengthen probes)\n\n    int home(const K &key) const;             // hashOf(key) % capacity\n    int findSlot(const K &key) const;         // slot holding key, or -1\n    void rehash();                            // capacity -> nextPrime(2 * capacity), re-insert ACTIVE entries\n    static bool isPrime(int n);\n    static int nextPrime(int n);\n};\n\ntemplate <class K, class V>\nHashTable<K, V>::HashTable(int capacity) {\n    table.resize(nextPrime(capacity < 2 ? 2 : capacity));\n    count = 0;\n    used = 0;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::home(const K &key) const {\n    return (int)(hashOf(key) % (unsigned int)table.size());\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::findSlot(const K &key) const {\n    int m = (int)table.size();\n    int i = home(key);\n    for (int probes = 0; probes < m; probes++) {\n        if (table[i].state == EMPTY) return -1;                       // an EMPTY slot ends the search\n        if (table[i].state == ACTIVE && table[i].key == key) return i; // DELETED: keep going\n        i = (i + 1) % m;\n    }\n    return -1;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::put(const K &key, const V &value) {\n    int at = findSlot(key);\n    if (at != -1) {\n        table[at].value = value;\n        return false;\n    }\n    if (2 * (used + 1) > (int)table.size()) rehash();               // keep load (with DELETED) <= 0.5\n    int m = (int)table.size();\n    int i = home(key);\n    while (table[i].state == ACTIVE) i = (i + 1) % m;               // first EMPTY or DELETED slot\n    if (table[i].state == EMPTY) used++;\n    table[i].key = key;\n    table[i].value = value;\n    table[i].state = ACTIVE;\n    count++;\n    return true;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::contains(const K &key) const {\n    return findSlot(key) != -1;\n}\n\ntemplate <class K, class V>\nV &HashTable<K, V>::get(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nconst V &HashTable<K, V>::get(const K &key) const {\n    int at = findSlot(key);\n    if (at == -1) throw NoSuchItemException();\n    return table[at].value;\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::remove(const K &key) {\n    int at = findSlot(key);\n    if (at == -1) return false;\n    table[at].state = DELETED;\n    count--;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::size() const {\n    return count;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::capacity() const {\n    return (int)table.size();\n}\n\ntemplate <class K, class V>\nstd::vector<K> HashTable<K, V>::keys() const {\n    std::vector<K> out;\n    for (size_t i = 0; i < table.size(); i++)\n        if (table[i].state == ACTIVE) out.push_back(table[i].key);\n    return out;\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::print() const {\n    for (size_t i = 0; i < table.size(); i++) {\n        std::cout << \"[\" << i << \"] \";\n        if (table[i].state == ACTIVE) std::cout << table[i].key << \":\" << table[i].value;\n        else if (table[i].state == DELETED) std::cout << \"X\";\n        else std::cout << \"-\";\n        std::cout << std::endl;\n    }\n}\n\ntemplate <class K, class V>\nvoid HashTable<K, V>::rehash() {\n    std::vector<HashEntry<K, V> > old = table;\n    table.clear();\n    table.resize(nextPrime(2 * (int)old.size()));\n    count = 0;\n    used = 0;\n    for (size_t i = 0; i < old.size(); i++)\n        if (old[i].state == ACTIVE) put(old[i].key, old[i].value);  // re-insert: every home slot changes\n}\n\ntemplate <class K, class V>\nbool HashTable<K, V>::isPrime(int n) {\n    if (n < 2) return false;\n    for (int d = 2; d * d <= n; d++)\n        if (n % d == 0) return false;\n    return true;\n}\n\ntemplate <class K, class V>\nint HashTable<K, V>::nextPrime(int n) {\n    while (!isPrime(n)) n++;\n    return n;\n}\n\n#endif // HASH_TABLE_H\n"},{"name":"Graph.h","locked":true,"src":"#ifndef GRAPH_H\n#define GRAPH_H\n\n#include <iostream>\n#include <string>\n#include <vector>\n#include <queue>\n#include <stack>\n#include <climits>\n\n#include \"HashTable.h\"\n#include \"NoSuchItemException.h\"\n\nstruct Edge {\n    int to;        // id of the other end\n    int weight;\n\n    Edge(int t, int w) : to(t), weight(w) {}\n};\n\n// Vertices have names; inside the graph each vertex is an id 0, 1, 2, ... (the order they were added).\nclass Graph {\npublic:\n    Graph(bool directed = false);\n\n    int addVertex(const std::string &name);                              // new id, or the existing id\n    void addEdge(const std::string &from, const std::string &to, int weight);   // adds missing vertices;\n                                                                         // undirected: stored in both lists\n    bool hasVertex(const std::string &name) const;\n    int idOf(const std::string &name) const;                             // NoSuchItemException if missing\n    const std::string &nameOf(int id) const;\n    int vertexCount() const;\n    int edgeCount() const;                                               // an undirected edge counts once\n    bool isDirected() const;\n    const std::vector<Edge> &neighbors(int id) const;                    // out-edges of id, in insertion order\n    int weightOf(const std::string &from, const std::string &to) const;  // -1 if there is no such edge\n    std::vector<std::string> bfsOrder(const std::string &start) const;  // names in BFS order from start\n    std::vector<int> inDegrees() const;                     // Part A\n    std::vector<std::string> topologicalOrder() const;     // Part B\n    void print() const;\n\nprivate:\n    bool directed;\n    HashTable<std::string, int> ids;          // name -> id\n    std::vector<std::string> names;           // id -> name\n    std::vector<std::vector<Edge> > adj;      // id -> out-edges\n    int numEdges;\n};\n\n#endif // GRAPH_H\n"},{"name":"Graph.cpp","starter":"#include \"Graph.h\"\n\nGraph::Graph(bool directed) {\n    this->directed = directed;\n    numEdges = 0;\n}\n\nint Graph::addVertex(const std::string &name) {\n    if (ids.contains(name)) return ids.get(name);\n    int id = (int)names.size();\n    ids.put(name, id);\n    names.push_back(name);\n    adj.push_back(std::vector<Edge>());\n    return id;\n}\n\nvoid Graph::addEdge(const std::string &from, const std::string &to, int weight) {\n    int u = addVertex(from);\n    int v = addVertex(to);\n    adj[u].push_back(Edge(v, weight));\n    if (!directed && u != v) adj[v].push_back(Edge(u, weight));\n    numEdges++;\n}\n\nbool Graph::hasVertex(const std::string &name) const {\n    return ids.contains(name);\n}\n\nint Graph::idOf(const std::string &name) const {\n    return ids.get(name);\n}\n\nconst std::string &Graph::nameOf(int id) const {\n    return names[id];\n}\n\nint Graph::vertexCount() const {\n    return (int)names.size();\n}\n\nint Graph::edgeCount() const {\n    return numEdges;\n}\n\nbool Graph::isDirected() const {\n    return directed;\n}\n\nconst std::vector<Edge> &Graph::neighbors(int id) const {\n    return adj[id];\n}\n\nint Graph::weightOf(const std::string &from, const std::string &to) const {\n    if (!hasVertex(from) || !hasVertex(to)) return -1;\n    int u = idOf(from), v = idOf(to);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (adj[u][i].to == v) return adj[u][i].weight;\n    return -1;\n}\n\nstd::vector<std::string> Graph::bfsOrder(const std::string &start) const {\n    std::vector<std::string> order;\n    int s = idOf(start);\n    std::vector<bool> seen(names.size(), false);\n    std::queue<int> q;\n    q.push(s);\n    seen[s] = true;\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        order.push_back(names[u]);\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (!seen[v]) {\n                seen[v] = true;\n                q.push(v);\n            }\n        }\n    }\n    return order;\n}\n\nvoid Graph::print() const {\n    for (size_t u = 0; u < names.size(); u++) {\n        std::cout << names[u] << \":\";\n        for (size_t i = 0; i < adj[u].size(); i++)\n            std::cout << \" \" << names[adj[u][i].to] << \"(\" << adj[u][i].weight << \")\";\n        std::cout << std::endl;\n    }\n}\n\n// ======================= TODO =======================\n\nstd::vector<int> Graph::inDegrees() const {\n    /* TODO Part A */\n    return std::vector<int>();\n}\n\nstd::vector<std::string> Graph::topologicalOrder() const {\n    /* TODO Part B */\n    return std::vector<std::string>();\n}\n","solution":"#include \"Graph.h\"\n\nGraph::Graph(bool directed) {\n    this->directed = directed;\n    numEdges = 0;\n}\n\nint Graph::addVertex(const std::string &name) {\n    if (ids.contains(name)) return ids.get(name);\n    int id = (int)names.size();\n    ids.put(name, id);\n    names.push_back(name);\n    adj.push_back(std::vector<Edge>());\n    return id;\n}\n\nvoid Graph::addEdge(const std::string &from, const std::string &to, int weight) {\n    int u = addVertex(from);\n    int v = addVertex(to);\n    adj[u].push_back(Edge(v, weight));\n    if (!directed && u != v) adj[v].push_back(Edge(u, weight));\n    numEdges++;\n}\n\nbool Graph::hasVertex(const std::string &name) const {\n    return ids.contains(name);\n}\n\nint Graph::idOf(const std::string &name) const {\n    return ids.get(name);\n}\n\nconst std::string &Graph::nameOf(int id) const {\n    return names[id];\n}\n\nint Graph::vertexCount() const {\n    return (int)names.size();\n}\n\nint Graph::edgeCount() const {\n    return numEdges;\n}\n\nbool Graph::isDirected() const {\n    return directed;\n}\n\nconst std::vector<Edge> &Graph::neighbors(int id) const {\n    return adj[id];\n}\n\nint Graph::weightOf(const std::string &from, const std::string &to) const {\n    if (!hasVertex(from) || !hasVertex(to)) return -1;\n    int u = idOf(from), v = idOf(to);\n    for (size_t i = 0; i < adj[u].size(); i++)\n        if (adj[u][i].to == v) return adj[u][i].weight;\n    return -1;\n}\n\nstd::vector<std::string> Graph::bfsOrder(const std::string &start) const {\n    std::vector<std::string> order;\n    int s = idOf(start);\n    std::vector<bool> seen(names.size(), false);\n    std::queue<int> q;\n    q.push(s);\n    seen[s] = true;\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        order.push_back(names[u]);\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (!seen[v]) {\n                seen[v] = true;\n                q.push(v);\n            }\n        }\n    }\n    return order;\n}\n\nvoid Graph::print() const {\n    for (size_t u = 0; u < names.size(); u++) {\n        std::cout << names[u] << \":\";\n        for (size_t i = 0; i < adj[u].size(); i++)\n            std::cout << \" \" << names[adj[u][i].to] << \"(\" << adj[u][i].weight << \")\";\n        std::cout << std::endl;\n    }\n}\n\n// ======================= TODO =======================\n\nstd::vector<int> Graph::inDegrees() const {\n    std::vector<int> in(names.size(), 0);\n    for (size_t u = 0; u < adj.size(); u++)\n        for (size_t i = 0; i < adj[u].size(); i++)\n            in[adj[u][i].to]++;              // one more arrow INTO that vertex\n    return in;\n}\n\nstd::vector<std::string> Graph::topologicalOrder() const {\n    std::vector<int> in = inDegrees();\n    std::queue<int> q;\n    for (size_t u = 0; u < in.size(); u++)\n        if (in[u] == 0) q.push((int)u);       // nothing has to come before these\n    std::vector<std::string> order;\n    while (!q.empty()) {\n        int u = q.front();\n        q.pop();\n        order.push_back(names[u]);\n        for (size_t i = 0; i < adj[u].size(); i++) {\n            int v = adj[u][i].to;\n            if (--in[v] == 0) q.push(v);     // its last prerequisite is done\n        }\n    }\n    if (order.size() != names.size()) return std::vector<std::string>();   // a cycle: some never reached 0\n    return order;\n}\n"},{"name":"MetroMap.h","locked":true,"src":"#ifndef METRO_MAP_H\n#define METRO_MAP_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// A metro network: stations joined by two-way connections; the weight is the travel time in minutes.\nclass MetroMap {\npublic:\n    MetroMap();\n\n    void addConnection(const std::string &a, const std::string &b, int minutes);\n    bool hasStation(const std::string &name) const;\n    int stationCount() const;\n    void print() const;\n\nprivate:\n    Graph net;    // undirected\n};\n\n#endif // METRO_MAP_H\n"},{"name":"MetroMap.cpp","locked":true,"src":"#include \"MetroMap.h\"\n\nMetroMap::MetroMap() : net(false) {\n}\n\nvoid MetroMap::addConnection(const std::string &a, const std::string &b, int minutes) {\n    net.addEdge(a, b, minutes);\n}\n\nbool MetroMap::hasStation(const std::string &name) const {\n    return net.hasVertex(name);\n}\n\nint MetroMap::stationCount() const {\n    return net.vertexCount();\n}\n\nvoid MetroMap::print() const {\n    net.print();\n}\n"},{"name":"CoursePlan.h","locked":true,"src":"#ifndef COURSE_PLAN_H\n#define COURSE_PLAN_H\n\n#include <string>\n#include <vector>\n\n#include \"Graph.h\"\n\n// Course prerequisites: an edge  pre -> course  means \"pre must be taken before course\".\nclass CoursePlan {\npublic:\n    CoursePlan();\n\n    void addCourse(const std::string &course);\n    void addPrerequisite(const std::string &pre, const std::string &course);\n    bool hasCourse(const std::string &course) const;\n    int courseCount() const;\n    int minSemesters() const;   // Part C\n    void print() const;\n\nprivate:\n    Graph deps;   // directed\n};\n\n#endif // COURSE_PLAN_H\n"},{"name":"CoursePlan.cpp","starter":"#include \"CoursePlan.h\"\n\nCoursePlan::CoursePlan() : deps(true) {\n}\n\nvoid CoursePlan::addCourse(const std::string &course) {\n    deps.addVertex(course);\n}\n\nvoid CoursePlan::addPrerequisite(const std::string &pre, const std::string &course) {\n    deps.addEdge(pre, course, 1);\n}\n\nbool CoursePlan::hasCourse(const std::string &course) const {\n    return deps.hasVertex(course);\n}\n\nint CoursePlan::courseCount() const {\n    return deps.vertexCount();\n}\n\nvoid CoursePlan::print() const {\n    deps.print();\n}\n\n// ======================= TODO =======================\n\nint CoursePlan::minSemesters() const {\n    /* TODO Part C */\n    return 0;\n}\n","solution":"#include \"CoursePlan.h\"\n\nCoursePlan::CoursePlan() : deps(true) {\n}\n\nvoid CoursePlan::addCourse(const std::string &course) {\n    deps.addVertex(course);\n}\n\nvoid CoursePlan::addPrerequisite(const std::string &pre, const std::string &course) {\n    deps.addEdge(pre, course, 1);\n}\n\nbool CoursePlan::hasCourse(const std::string &course) const {\n    return deps.hasVertex(course);\n}\n\nint CoursePlan::courseCount() const {\n    return deps.vertexCount();\n}\n\nvoid CoursePlan::print() const {\n    deps.print();\n}\n\n// ======================= TODO =======================\n\nint CoursePlan::minSemesters() const {\n    std::vector<std::string> order = deps.topologicalOrder();\n    if ((int)order.size() != deps.vertexCount()) return -1;     // circular prerequisites\n    std::vector<int> sem(deps.vertexCount(), 1);               // every course needs at least semester 1\n    int best = 0;\n    for (size_t i = 0; i < order.size(); i++) {\n        int u = deps.idOf(order[i]);                           // all of u's prerequisites are already placed\n        if (sem[u] > best) best = sem[u];\n        const std::vector<Edge> &out = deps.neighbors(u);\n        for (size_t k = 0; k < out.size(); k++)\n            if (sem[u] + 1 > sem[out[k].to]) sem[out[k].to] = sem[u] + 1;\n    }\n    return best;\n}\n"},{"name":"NoSuchItemException.h","locked":true,"src":"#ifndef NO_SUCH_ITEM_EXCEPTION_H\n#define NO_SUCH_ITEM_EXCEPTION_H\n\n#include <exception>\n\nclass NoSuchItemException : public std::exception {\npublic:\n    const char *what() const throw() { return \"No such item\"; }\n};\n\n#endif\n"},{"name":"proj_test.h","locked":true,"src":"#ifndef PROJ_TEST_H\n#define PROJ_TEST_H\n// Used by the tests (read-only).\n#include <iostream>\n#include <vector>\n#include <string>\n#include \"HashTable.h\"\n#include \"Graph.h\"\n#include \"MetroMap.h\"\n#include \"CoursePlan.h\"\nusing namespace std;\n\ntemplate <class X>\nvoid printVec(const vector<X> &v) {\n    cout << \"[\";\n    for (size_t i = 0; i < v.size(); i++) cout << (i ? \" \" : \"\") << v[i];\n    cout << \"]\" << endl;\n}\n\n// A small piece of the Ankara rail network (minutes between neighbouring stations).\nMetroMap ankara() {\n    MetroMap m;\n    m.addConnection(\"Kizilay\", \"Sihhiye\", 2);      // M1\n    m.addConnection(\"Sihhiye\", \"Ulus\", 3);\n    m.addConnection(\"Ulus\", \"Akkopru\", 4);\n    m.addConnection(\"Akkopru\", \"Batikent\", 6);\n    m.addConnection(\"Kizilay\", \"Necatibey\", 2);    // M2\n    m.addConnection(\"Necatibey\", \"Bilkent\", 7);\n    m.addConnection(\"Bilkent\", \"Koru\", 5);\n    m.addConnection(\"Asti\", \"Emek\", 3);            // Ankaray\n    m.addConnection(\"Emek\", \"Besevler\", 4);\n    m.addConnection(\"Besevler\", \"Maltepe\", 3);\n    m.addConnection(\"Maltepe\", \"Kizilay\", 3);\n    m.addConnection(\"Kizilay\", \"Kolej\", 2);\n    m.addConnection(\"Kolej\", \"Dikimevi\", 4);\n    m.addConnection(\"Besevler\", \"Sihhiye\", 5);     // a walking link: makes a cycle\n    return m;\n}\n\n// Prerequisites: pre -> course.\nCoursePlan samplePlan() {\n    CoursePlan c;\n    c.addPrerequisite(\"PROG101\", \"PROG102\");\n    c.addPrerequisite(\"PROG102\", \"DATA201\");\n    c.addPrerequisite(\"CALC101\", \"DISC202\");\n    c.addPrerequisite(\"DATA201\", \"ALGO301\");\n    c.addPrerequisite(\"DISC202\", \"ALGO301\");\n    c.addPrerequisite(\"DATA201\", \"DBMS351\");\n    c.addPrerequisite(\"ALGO301\", \"GRAF477\");\n    c.addCourse(\"PHYS105\");\n    return c;\n}\n#endif\n"}],"myTest":"#include \"proj_test.h\"\n\nint main()\n{\n    CoursePlan c = samplePlan();\n    cout << c.minSemesters() << endl;\n    return 0;\n}\n"});

// ================= hashing + graphs pattern cards (Tactics) =================
Object.assign(PATTERNS, {
  'l3-layers': { lab: 3, name: 'Go down the layers (HashTable → Graph → MetroMap)', see: 'a function on MetroMap / CoursePlan: it only has net / deps',
    shape: 'The top class owns one Graph and nothing else. It cannot see adj, names or ids — only Graph\'s public functions: hasVertex, idOf, nameOf, vertexCount, neighbors(id), weightOf, bfsOrder and whatever the earlier parts added. Check names first (hasVertex), then work with ids.',
    sig: 'if (!net.hasVertex(a)) return …;  int s = net.idOf(a);  const std::vector<Edge> &out = net.neighbors(s);',
    trace: ['which layer am I on?', 'which public functions does the layer below give me?', 'can an earlier part do the hard work?'],
    traps: ['writing adj / names inside MetroMap (does not compile: private)', 'calling idOf on a missing name (throws) instead of checking hasVertex', 'forgetting that an undirected edge appears in both neighbour lists'] },
  'l3-chain': { lab: 3, name: 'Bucket walk (separate chaining)', see: 'put / get / remove / rehash in a vector of lists of (key, value) pairs',
    shape: 'One bucket only: buckets[home(key)], taken by REFERENCE. Walk it with an iterator from begin() to end(); it->first is the key, it->second the value. New pairs go to the back; erase(it) ends the walk.',
    sig: 'std::list<std::pair<K, V> > &chain = buckets[home(key)]; for (typename std::list<std::pair<K, V> >::iterator it = chain.begin(); it != chain.end(); ++it) if (it->first == key) { ... }',
    trace: ['an empty bucket', 'the key first in its bucket', 'the key last in a long bucket', 'a missing key in a non-empty bucket', 'the put that triggers rehash'],
    traps: ['taking the bucket by value (a copy: changes are lost)', 'using home(key) from before rehash() after the size changed', 'using it after erase(it)', 'rehash that walks the vector it is filling, or resets count and then calls put'] },
  'l3-probe': { lab: 3, name: 'Linear-probing walk', see: 'find / insert / remove / probe length in an open-addressing table (EMPTY · ACTIVE · DELETED)',
    shape: 'Start at home = hashOf(key) % m and step i = (i + 1) % m. EMPTY ends every search. DELETED is skipped by find, reusable by insert. Remove writes DELETED, never EMPTY.',
    sig: 'int i = home(key); for (int p = 0; p < m; p++) { if (EMPTY) return -1; if (ACTIVE && key == key) return i; i = (i + 1) % m; }',
    trace: ['a key at its home', 'a key two steps from home', 'a missing key', 'a key behind a DELETED slot', 'wrap-around from the last slot to 0'],
    traps: ['stopping at DELETED (later keys become unfindable)', 'forgetting % m (runs off the end)', 'used++ when a DELETED slot is reused', 'rehash by copying slot i → slot i'] },
  'l3-rehash': { lab: 3, name: 'Rehash = new prime size + re-insert', see: 'load factor, grow, nextPrime, "keep it at most half full"',
    shape: 'Copy the old vector, make a fresh table of nextPrime(2 · old) EMPTY slots, reset the counters, then put() every ACTIVE entry. Every home slot changes because m changed; DELETED entries disappear.',
    sig: 'std::vector<HashEntry<K, V> > old = table; table.clear(); table.resize(nextPrime(2 * (int)old.size())); count = used = 0; for (…) if (old[i].state == ACTIVE) put(old[i].key, old[i].value);',
    trace: ['3 keys in m = 5 → m = 11', 'with one DELETED slot', 'two rehashes in a row'],
    traps: ['resizing in place (old keys at wrong slots)', 'forgetting to reset count / used (they double)', 'isPrime(1) returning true'] },
  'l3-bfs': { lab: 3, name: 'BFS with a queue', see: 'fewest edges / stops / hops, visit by distance, "level by level"',
    shape: 'queue<int>; mark seen (or set dist) when you PUSH. Pop the front, visit, push every unseen neighbour in adjacency order. dist[v] = dist[u] + 1 is the fewest edges. For the path, store parent[v] = u and walk back from the target, then reverse.',
    sig: 'std::vector<int> dist(n, -1); dist[s] = 0; q.push(s); while (!q.empty()) { int u = q.front(); q.pop(); for (each u → v) if (dist[v] == -1) { dist[v] = dist[u] + 1; q.push(v); } }',
    trace: ['start = target', 'unreachable target', 'directed edge the wrong way', 'two equal-length routes (which one is printed?)'],
    traps: ['marking seen at pop: a vertex is pushed twice', 'returning 0 instead of -1 when unreachable', 'path printed backwards (forgot reverse)'] },
  'l3-dfs': { lab: 3, name: 'DFS + the outer loop (components)', see: 'components / islands / "same component" / reach everything / cycle',
    shape: 'dfs(u): mark u, then recurse into each unseen neighbour. Components: loop over every vertex; each still-unseen one starts a new dfs → count++. Directed cycle: colours white / gray (on the stack) / black; reaching a gray vertex = cycle.',
    sig: 'void dfs(int u, std::vector<bool> &seen) { seen[u] = true; for (each u → v) if (!seen[v]) dfs(v, seen); }   for (u = 0 .. n-1) if (!seen[u]) { c++; dfs(u, seen); }',
    trace: ['a lone vertex', 'two islands', 'empty graph → 0'],
    traps: ['no outer loop: only the first component', 'passing seen by value (copies; nothing stays marked)', 'recursing before marking (infinite recursion on a cycle)'] },
  'l3-dijkstra': { lab: 3, name: 'Dijkstra (weights ≥ 0)', see: 'fastest / cheapest / shortest TOTAL weight, minutes, km',
    shape: 'dist = INT_MAX, dist[s] = 0. Repeat: the unfinished vertex with the smallest finite dist is final; relax its edges: if dist[u] + w < dist[v] → dist[v] = dist[u] + w (prev[v] = u). O(V²) with a loop, O(E log V) with priority_queue<pair<int,int>, vector<…>, greater<…> >.',
    sig: 'for (int r = 0; r < n; r++) { int u = -1; for (v) if (!done[v] && dist[v] != INT_MAX && (u == -1 || dist[v] < dist[u])) u = v; if (u == -1) break; done[u] = true; for (each u → v, w) if (dist[u] + w < dist[v]) dist[v] = dist[u] + w; }',
    trace: ['a detour cheaper than the direct edge', 'unreachable → -1', 'start = target → 0'],
    traps: ['picking an INT_MAX vertex: INT_MAX + w overflows', 'BFS instead of Dijkstra (fewest edges ≠ least weight)', 'not skipping finished vertices'] },
  'l3-topo': { lab: 3, name: 'Topological order (Kahn)', see: 'prerequisites, "before", order of tasks, semesters, directed + no cycle',
    shape: 'in-degree of every vertex; queue all in = 0 in id order; pop u → output; for each u → v: --in[v], push when 0. Fewer outputs than vertices = cycle. Longest chain: walk the order and set level[v] = max(level[v], level[u] + 1).',
    sig: 'std::vector<int> in = inDegrees(); for (u) if (in[u] == 0) q.push(u); while (!q.empty()) { u = front; pop; out.push_back(u); for (each u → v) if (--in[v] == 0) q.push(v); }',
    trace: ['a diamond', 'a cycle → empty', 'vertices added in reverse order'],
    traps: ['counting out-degree instead of in-degree', 'not detecting the cycle (returning a partial order)', 'seeding the queue in the wrong order (tests expect id order)'] },
});
Object.assign(FAMPAT, { 'proj-warm': ['l3-layers', 'l3-probe', 'l3-bfs'], 'proj-extra': ['l3-chain'] });
Object.assign(QPAT, {
  'proj-hash1': ['l3-probe'], 'proj-chain': ['l3-chain'], 'proj-hash2': ['l3-rehash', 'l3-probe'], 'proj-graph1': ['l3-layers'], 'proj-bfs': ['l3-bfs', 'l3-layers'],
  'proj-components': ['l3-dfs', 'l3-layers'], 'proj-dijkstra': ['l3-dijkstra', 'l3-layers'], 'proj-topo': ['l3-topo', 'l3-layers'],
});

