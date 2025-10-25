import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency } from "@/lib/utils";

interface AgentPerformance {
  name: string;
  sales: number;
  items: number;
}

interface AgentPerformanceTableProps {
  agents: AgentPerformance[];
  currencyCode: string;
}

export function AgentPerformanceTable({ agents, currencyCode }: AgentPerformanceTableProps) {
  if (agents.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Agent Performance</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Agent</TableHead>
              <TableHead className="text-right">Total Sales</TableHead>
              <TableHead className="text-right">Items Sold</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {agents.map((agent, idx) => (
              <TableRow key={idx}>
                <TableCell className="font-medium">{agent.name}</TableCell>
                <TableCell className="text-right font-medium">
                  {formatCurrency(agent.sales, currencyCode)}
                </TableCell>
                <TableCell className="text-right">{agent.items}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
