import { useCallback, useState } from 'react';
import { Upload } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';

interface FileUploaderProps {
  onFileSelect: (file: File) => void;
  onSampleLoad: () => void;
  disabled?: boolean;
}

export function FileUploader({ onFileSelect, onSampleLoad, disabled }: FileUploaderProps) {
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragOver(false);
      if (disabled) return;

      const file = event.dataTransfer.files[0];
      if (file && file.name.toLowerCase().endsWith('.csv')) {
        onFileSelect(file);
      }
    },
    [disabled, onFileSelect]
  );

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={cn(
          'flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 transition-colors',
          dragOver ? 'border-primary bg-primary/5' : 'border-muted-foreground/25',
          disabled && 'opacity-50'
        )}
      >
        <Upload className="mb-4 h-10 w-10 text-muted-foreground" />
        <p className="mb-2 text-lg font-medium">CSV 파일을 드래그하거나 선택하세요</p>
        <p className="mb-4 text-sm text-muted-foreground">최대 10MB, .csv 형식만 지원</p>
        <label className="cursor-pointer">
          <input
            type="file"
            accept=".csv"
            className="hidden"
            disabled={disabled}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onFileSelect(file);
            }}
          />
          <Button variant="default" disabled={disabled} type="button">
            파일 선택
          </Button>
        </label>
      </div>

      <div className="flex justify-center">
        <Button variant="outline" onClick={onSampleLoad} disabled={disabled}>
          Mercedes 샘플 데이터 사용
        </Button>
      </div>
    </div>
  );
}
