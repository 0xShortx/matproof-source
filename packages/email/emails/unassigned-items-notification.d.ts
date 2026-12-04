interface UnassignedItem {
    type: 'task' | 'policy' | 'risk' | 'vendor';
    id: string;
    name: string;
}
interface Props {
    userName: string;
    organizationName: string;
    organizationId: string;
    removedMemberName: string;
    unassignedItems: UnassignedItem[];
    email?: string;
}
export declare const UnassignedItemsNotificationEmail: ({ userName, organizationName, organizationId, removedMemberName, unassignedItems, email, }: Props) => import("react/jsx-runtime").JSX.Element;
export default UnassignedItemsNotificationEmail;
