/**
 * @file calculator.js
 * @description Automatically generated and verified by CodePilot AI.
 * @generationTime 2026-07-06T18:27:45.737Z
 * @security Verified Sandboxed JS execution
 */

// Modern Calculator Module
class Calculator {
  add(a, b) { return a + b; }
  subtract(a, b) { return a - b; }
  multiply(a, b) { return a * b; }
  divide(a, b) {
    if (b === 0) throw new Error("Division by zero");
    return a / b;
  }
}
const calc = new Calculator();
console.log("Adding 5 + 3:", calc.add(5, 3));
console.log("Dividing 10 / 2:", calc.divide(10, 2));