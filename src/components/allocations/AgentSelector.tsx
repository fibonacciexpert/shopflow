import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Agent {
  id: string;
  full_name: string;
  phone: string;
}

interface AgentSelectorProps {
  agents: Agent[];
  selectedAgent: string;
  onAgentChange: (agentId: string) => void;
  disabled?: boolean;
}

export const AgentSelector = ({ agents, selectedAgent, onAgentChange, disabled }: AgentSelectorProps) => {
  return (
    <div className="space-y-2">
      <Label>Field Agent *</Label>
      <Select value={selectedAgent} onValueChange={onAgentChange} disabled={disabled}>
        <SelectTrigger>
          <SelectValue placeholder="Select agent" />
        </SelectTrigger>
        <SelectContent>
          {agents.length === 0 ? (
            <div className="p-2 text-sm text-muted-foreground text-center">
              No field agents available
            </div>
          ) : (
            agents.map((agent) => (
              <SelectItem key={agent.id} value={agent.id}>
                {agent.full_name} - {agent.phone}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
};
