---
id: synthetic-ccao-0193
domain: d4
choiceIds: [A, B, C]
correctChoiceIds: [B]
---

# en

## Question

Synthetic Markdown preview: A warehouse robot sorts colored tiles. It must **verify each tile label** before accepting the tile.

Which action performs the required check?

## A

Accept the tile without checking its label.

## B

Inspect the label and accept the tile only if it is valid.

## C

Record the tile without verifying its label.

## Explanation

**[[choice:B]] is correct.** The robot must validate the input _before_ accepting it. The other actions skip verification.

The diagram shows how a valid label leads to acceptance and an invalid label stops the operation.

```mermaid
flowchart TD
    A[Read tile label] --> B{Valid?}
    B -->|Yes| C[Accept tile]
    B -->|No| D[Stop]
```

---

# vi

## Question

Câu hỏi Markdown thử nghiệm: Rô-bốt trong kho phân loại các ô màu. Rô-bốt phải **kiểm tra nhãn của từng ô** trước khi chấp nhận.

Thao tác nào thực hiện đúng bước kiểm tra bắt buộc?

## A

Chấp nhận ô màu mà không kiểm tra nhãn.

## B

Kiểm tra nhãn và chỉ chấp nhận ô màu nếu nhãn hợp lệ.

## C

Ghi nhận ô màu mà không xác minh nhãn.

## Explanation

**[[choice:B]] là đáp án đúng.** Rô-bốt phải xác thực dữ liệu đầu vào _trước khi_ chấp nhận. Các thao tác còn lại đều bỏ qua bước kiểm tra.

Sơ đồ cho thấy nhãn hợp lệ dẫn đến việc chấp nhận ô màu, còn nhãn không hợp lệ khiến quy trình dừng lại.

```mermaid
flowchart TD
    A[Đọc nhãn] --> B{Hợp lệ?}
    B -->|Có| C[Chấp nhận]
    B -->|Không| D[Dừng]
```

---

# ja

## Question

Markdown の試験問題：倉庫のロボットが色付きのタイルを仕分けます。タイルを受け入れる前に **ラベルを確認する** 必要があります。

必要な確認を実行する操作はどれですか。

## A

ラベルを確認せずにタイルを受け入れる。

## B

ラベルを確認し、有効な場合のみタイルを受け入れる。

## C

ラベルを確認せずにタイルを記録する。

## Explanation

**[[choice:B]] が正解です。** ロボットはタイルを受け入れる _前に_ 入力を検証する必要があります。他の操作は検証を省略しています。

図は、有効なラベルなら受け入れ、無効なら処理を停止する流れを示します。

```mermaid
flowchart TD
    A[ラベル確認] --> B{有効?}
    B -->|はい| C[受け入れ]
    B -->|いいえ| D[停止]
```
