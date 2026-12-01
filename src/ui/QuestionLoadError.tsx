import { Button } from './components/button';

export function QuestionLoadError({
  retry,
  loading = false,
}: {
  retry?: () => void;
  loading?: boolean;
}) {
  if (loading) return <p role="status">Đang tải câu hỏi…</p>;

  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-2"
    >
      <p>Không thể tải câu hỏi. Hãy kiểm tra kết nối rồi thử lại.</p>
      <Button
        id="retry-question"
        variant="outline"
        onClick={retry}
      >
        Thử lại
      </Button>
    </div>
  );
}
