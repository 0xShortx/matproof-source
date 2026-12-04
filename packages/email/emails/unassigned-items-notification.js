"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnassignedItemsNotificationEmail = void 0;
const jsx_runtime_1 = require("react/jsx-runtime");
const components_1 = require("@react-email/components");
const footer_1 = require("../components/footer");
const logo_1 = require("../components/logo");
const unsubscribe_link_1 = require("../components/unsubscribe-link");
const unsubscribe_1 = require("../lib/unsubscribe");
const UnassignedItemsNotificationEmail = ({ userName, organizationName, organizationId, removedMemberName, unassignedItems, email, }) => {
    const baseUrl = process.env.NEXT_PUBLIC_BETTER_AUTH_URL ?? 'https://app.matproof.com';
    const link = `${baseUrl}/${organizationId}`;
    const getItemTypeLabel = (type) => {
        switch (type) {
            case 'task':
                return 'Task';
            case 'policy':
                return 'Policy';
            case 'risk':
                return 'Risk';
            case 'vendor':
                return 'Vendor';
        }
    };
    const getItemUrl = (item) => {
        switch (item.type) {
            case 'task':
                return `${baseUrl}/${organizationId}/tasks/${item.id}`;
            case 'policy':
                return `${baseUrl}/${organizationId}/policies/${item.id}`;
            case 'risk':
                return `${baseUrl}/${organizationId}/risk/${item.id}`;
            case 'vendor':
                return `${baseUrl}/${organizationId}/vendors/${item.id}`;
        }
    };
    const groupedItems = unassignedItems.reduce((acc, item) => {
        if (!acc[item.type]) {
            acc[item.type] = [];
        }
        acc[item.type].push(item);
        return acc;
    }, {});
    return ((0, jsx_runtime_1.jsx)(components_1.Html, { children: (0, jsx_runtime_1.jsxs)(components_1.Tailwind, { children: [(0, jsx_runtime_1.jsxs)("head", { children: [(0, jsx_runtime_1.jsx)(components_1.Font, { fontFamily: "Geist", fallbackFontFamily: "Helvetica", webFont: {
                                url: 'https://app.matproof.com/fonts/geist/geist-sans-latin-400-normal.woff2',
                                format: 'woff2',
                            }, fontWeight: 400, fontStyle: "normal" }), (0, jsx_runtime_1.jsx)(components_1.Font, { fontFamily: "Geist", fallbackFontFamily: "Helvetica", webFont: {
                                url: 'https://app.matproof.com/fonts/geist/geist-sans-latin-500-normal.woff2',
                                format: 'woff2',
                            }, fontWeight: 500, fontStyle: "normal" })] }), (0, jsx_runtime_1.jsx)(components_1.Preview, { children: "Member removed - items require reassignment" }), (0, jsx_runtime_1.jsx)(components_1.Body, { className: "mx-auto my-auto bg-[#fff] font-sans", children: (0, jsx_runtime_1.jsxs)(components_1.Container, { className: "mx-auto my-[40px] max-w-[600px] border-transparent p-[20px] md:border-[#E8E7E1]", style: { borderStyle: 'solid', borderWidth: 1 }, children: [(0, jsx_runtime_1.jsx)(logo_1.Logo, {}), (0, jsx_runtime_1.jsx)(components_1.Heading, { className: "mx-0 my-[30px] p-0 text-center text-[24px] font-normal text-[#121212]", children: "Member Removed - Items Require Reassignment" }), (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212]", children: ["Hi ", userName, ","] }), (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212]", children: [(0, jsx_runtime_1.jsx)("strong", { children: removedMemberName }), " has been removed from", ' ', (0, jsx_runtime_1.jsx)("strong", { children: organizationName }), ". As a result, the following items that were previously assigned to them now require a new assignee:"] }), Object.entries(groupedItems).map(([type, items]) => ((0, jsx_runtime_1.jsxs)(components_1.Section, { className: "my-[12px]", children: [(0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[16px] font-medium text-[#121212] mb-[8px] mt-0", children: [getItemTypeLabel(type), "s (", items.length, ")"] }), (0, jsx_runtime_1.jsx)("ul", { className: "list-disc pl-[12px]", children: items.map((item) => ((0, jsx_runtime_1.jsx)("li", { className: "text-[14px] leading-[24px] text-[#121212]", children: (0, jsx_runtime_1.jsx)(components_1.Link, { href: getItemUrl(item), className: "text-[#121212] underline", children: item.name }) }, item.id))) })] }, type))), (0, jsx_runtime_1.jsx)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212] mt-[24px]", children: "Please log in to assign these items to appropriate team members." }), (0, jsx_runtime_1.jsx)(components_1.Section, { className: "mt-[32px] mb-[42px] text-center", children: (0, jsx_runtime_1.jsx)("a", { href: link, className: "text-primary border border-solid border-[#121212] bg-transparent px-6 py-3 text-center text-[14px] font-medium text-[#121212] no-underline inline-block", children: "View Organization" }) }), email && (0, jsx_runtime_1.jsx)(unsubscribe_link_1.UnsubscribeLink, { email: email, unsubscribeUrl: (0, unsubscribe_1.getUnsubscribeUrl)(email) }), (0, jsx_runtime_1.jsx)("br", {}), (0, jsx_runtime_1.jsx)(footer_1.Footer, {})] }) })] }) }));
};
exports.UnassignedItemsNotificationEmail = UnassignedItemsNotificationEmail;
exports.default = exports.UnassignedItemsNotificationEmail;
//# sourceMappingURL=unassigned-items-notification.js.map