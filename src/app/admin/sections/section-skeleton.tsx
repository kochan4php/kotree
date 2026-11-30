'use client';

import { Card } from '@/components/ui/card';
import Skeleton from '@/components/ui/skeleton';

// M27: a panel-shaped placeholder so each half of the dashboard can render
// the moment its data lands instead of waiting for the slowest query.
export function SectionSkeleton({ label }: { label: string }) {
  return (
    <Card className="fluid-glass">
      <div className="relative z-10 space-y-3">
        <h2 className="sr-only">{label}</h2>
        <Skeleton rows={4} />
      </div>
    </Card>
  );
}
