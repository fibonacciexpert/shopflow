import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Search } from "lucide-react";

interface SimCard {
  id: string;
  barcode: string;
  iccid: string | null;
  item_name: string | null;
  status: string;
}

interface SimCardSelectorProps {
  simCards: SimCard[];
  selectedSims: Set<string>;
  onToggleSim: (simId: string) => void;
}

export const SimCardSelector = ({ simCards, selectedSims, onToggleSim }: SimCardSelectorProps) => {
  const [simSearch, setSimSearch] = useState("");

  const filteredSims = simCards.filter(
    (sim) =>
      sim.barcode.toLowerCase().includes(simSearch.toLowerCase()) ||
      sim.iccid?.toLowerCase().includes(simSearch.toLowerCase()) ||
      sim.item_name?.toLowerCase().includes(simSearch.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by barcode, ICCID..."
          value={simSearch}
          onChange={(e) => setSimSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="border rounded-md max-h-[300px] overflow-y-auto">
        {filteredSims.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            No available SIM cards
          </div>
        ) : (
          <div className="divide-y">
            {filteredSims.map((sim) => (
              <div
                key={sim.id}
                className="flex items-center gap-3 p-3 hover:bg-muted/50 cursor-pointer"
                onClick={() => onToggleSim(sim.id)}
              >
                <Checkbox
                  checked={selectedSims.has(sim.id)}
                  onCheckedChange={() => onToggleSim(sim.id)}
                />
                <div className="flex-1">
                  <div className="font-medium">{sim.barcode}</div>
                  {sim.iccid && (
                    <div className="text-sm text-muted-foreground">
                      ICCID: {sim.iccid}
                    </div>
                  )}
                  {sim.item_name && (
                    <div className="text-sm text-muted-foreground">
                      {sim.item_name}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
