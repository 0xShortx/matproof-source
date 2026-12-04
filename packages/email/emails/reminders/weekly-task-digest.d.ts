interface Props {
    email: string;
    userName: string;
    organizationName: string;
    organizationId: string;
    tasks: Array<{
        id: string;
        title: string;
    }>;
}
export declare const WeeklyTaskDigestEmail: ({ email, userName, organizationName, organizationId, tasks, }: Props) => import("react/jsx-runtime").JSX.Element;
export default WeeklyTaskDigestEmail;
