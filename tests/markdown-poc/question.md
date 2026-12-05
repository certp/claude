## Question

A synthetic assistant must **validate an input** before returning a result. Which sequence is correct?

## A

Validate the input, then return the result.

## B

Return the result, then validate the input.

## Explanation

**Choice A** is correct. Validation must happen _before_ returning a result. A failed validation should stop the operation.

```mermaid
flowchart TD
    A[Input] --> B{Valid?}
    B -->|Yes| C[Return result]
    B -->|No| D[Stop]
```
