interface Props {
    email: string;
    userName: string;
    policyName: string;
    organizationName: string;
    organizationId: string;
    notificationType: 'new' | 'updated' | 're-acceptance';
}
export declare const PolicyNotificationEmail: ({ email, userName, policyName, organizationName, organizationId, notificationType, }: Props) => import("react/jsx-runtime").JSX.Element;
export default PolicyNotificationEmail;
