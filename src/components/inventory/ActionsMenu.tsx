import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreVertical, Edit, Eye, Trash2, Power } from "lucide-react";

interface ActionsMenuProps {
  onEdit?: () => void;
  onView?: () => void;
  onDelete?: () => void;
  onToggleStatus?: () => void;
  status?: string;
  permissions: {
    canEdit: boolean;
    canDelete: boolean;
    canChangeStatus: boolean;
  };
}

export const ActionsMenu = ({
  onEdit,
  onView,
  onDelete,
  onToggleStatus,
  status,
  permissions,
}: ActionsMenuProps) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {onView && (
          <DropdownMenuItem onClick={onView}>
            <Eye className="h-4 w-4 mr-2" />
            View Details
          </DropdownMenuItem>
        )}
        {permissions.canEdit && onEdit && (
          <DropdownMenuItem onClick={onEdit}>
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </DropdownMenuItem>
        )}
        {permissions.canChangeStatus && onToggleStatus && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onToggleStatus}>
              <Power className="h-4 w-4 mr-2" />
              {status === "active" ? "Disable" : "Enable"}
            </DropdownMenuItem>
          </>
        )}
        {permissions.canDelete && onDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive">
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
