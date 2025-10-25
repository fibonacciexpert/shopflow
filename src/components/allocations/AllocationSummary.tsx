import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";

interface AllocationSummaryProps {
  totalSims: number;
  totalAirtime: number;
  totalAirtimeUnits: number;
  notes: string;
  onNotesChange: (notes: string) => void;
}

export const AllocationSummary = ({
  totalSims,
  totalAirtime,
  totalAirtimeUnits,
  notes,
  onNotesChange,
}: AllocationSummaryProps) => {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Notes (Optional)</Label>
        <Textarea
          placeholder="Add any notes about this allocation..."
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          rows={3}
        />
      </div>

      <Card className="bg-muted/50">
        <CardContent className="pt-4">
          <div className="text-sm space-y-1">
            <div className="font-semibold">Allocation Summary:</div>
            <div>• {totalSims} SIM cards</div>
            <div>
              • {totalAirtime} airtime items ({totalAirtimeUnits} total units)
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
