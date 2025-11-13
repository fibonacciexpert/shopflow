import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { CalendarIcon, Download } from "lucide-react";
import { format, subDays } from "date-fns";
import { cn } from "@/lib/utils";

interface Shop {
  id: string;
  name: string;
}

interface ReportsFiltersProps {
  dateFrom: Date;
  dateTo: Date;
  selectedShop: string;
  shops: Shop[];
  userRole: string;
  includeTestData: boolean;
  onDateFromChange: (date: Date) => void;
  onDateToChange: (date: Date) => void;
  onShopChange: (shopId: string) => void;
  onIncludeTestDataChange: (include: boolean) => void;
  onExport: () => void;
}

export function ReportsFilters({
  dateFrom,
  dateTo,
  selectedShop,
  shops,
  userRole,
  includeTestData,
  onDateFromChange,
  onDateToChange,
  onShopChange,
  onIncludeTestDataChange,
  onExport,
}: ReportsFiltersProps) {
  const handleDateRangeChange = (value: string) => {
    const today = new Date();
    switch (value) {
      case "today":
        onDateFromChange(today);
        onDateToChange(today);
        break;
      case "7days":
        onDateFromChange(subDays(today, 7));
        onDateToChange(today);
        break;
      case "30days":
        onDateFromChange(subDays(today, 30));
        onDateToChange(today);
        break;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Reports</h1>
          <p className="text-muted-foreground">Analytics and insights</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
        {(userRole === "admin" || userRole === "manager") && (
          <Select value={selectedShop} onValueChange={onShopChange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select shop" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Shops</SelectItem>
              {shops.map((shop) => (
                <SelectItem key={shop.id} value={shop.id}>
                  {shop.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select defaultValue="7days" onValueChange={handleDateRangeChange}>
          <SelectTrigger className="w-[140px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="7days">Last 7 Days</SelectItem>
            <SelectItem value="30days">Last 30 Days</SelectItem>
          </SelectContent>
        </Select>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn("justify-start text-left font-normal", !dateFrom && "text-muted-foreground")}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {dateFrom ? format(dateFrom, "PPP") : "From date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={dateFrom}
              onSelect={(date) => date && onDateFromChange(date)}
              initialFocus
              className="pointer-events-auto"
            />
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn("justify-start text-left font-normal", !dateTo && "text-muted-foreground")}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {dateTo ? format(dateTo, "PPP") : "To date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={dateTo}
              onSelect={(date) => date && onDateToChange(date)}
              initialFocus
              className="pointer-events-auto"
            />
          </PopoverContent>
        </Popover>
          <Button onClick={onExport} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>
      {userRole === "admin" && (
        <div className="flex items-center space-x-2 bg-muted/50 p-3 rounded-lg border">
          <Switch
            id="include-test-data"
            checked={includeTestData}
            onCheckedChange={onIncludeTestDataChange}
          />
          <Label htmlFor="include-test-data" className="cursor-pointer">
            Include Test Shop Data
          </Label>
        </div>
      )}
    </div>
  );
}
