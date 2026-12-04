"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PolicyNotificationEmail = void 0;
const jsx_runtime_1 = require("react/jsx-runtime");
const components_1 = require("@react-email/components");
const footer_1 = require("../components/footer");
const logo_1 = require("../components/logo");
const unsubscribe_link_1 = require("../components/unsubscribe-link");
const unsubscribe_1 = require("../lib/unsubscribe");
const PolicyNotificationEmail = ({ email, userName, policyName, organizationName, organizationId, notificationType, }) => {
    const link = `${process.env.NEXT_PUBLIC_PORTAL_URL ?? 'https://portal.matproof.com'}/${organizationId}`;
    const subjectText = 'Please review and accept this policy';
    const getBodyText = () => {
        switch (notificationType) {
            case 'new':
                return `The "${policyName}" policy has been created.`;
            case 'updated':
            case 're-acceptance':
                return `The "${policyName}" policy has been updated.`;
            default:
                return `Please review and accept the policy "${policyName}".`;
        }
    };
    return ((0, jsx_runtime_1.jsx)(components_1.Html, { children: (0, jsx_runtime_1.jsxs)(components_1.Tailwind, { children: [(0, jsx_runtime_1.jsxs)("head", { children: [(0, jsx_runtime_1.jsx)(components_1.Font, { fontFamily: "Geist", fallbackFontFamily: "Helvetica", webFont: {
                                url: 'https://app.matproof.com/fonts/geist/geist-sans-latin-400-normal.woff2',
                                format: 'woff2',
                            }, fontWeight: 400, fontStyle: "normal" }), (0, jsx_runtime_1.jsx)(components_1.Font, { fontFamily: "Geist", fallbackFontFamily: "Helvetica", webFont: {
                                url: 'https://app.matproof.com/fonts/geist/geist-sans-latin-500-normal.woff2',
                                format: 'woff2',
                            }, fontWeight: 500, fontStyle: "normal" })] }), (0, jsx_runtime_1.jsx)(components_1.Preview, { children: subjectText }), (0, jsx_runtime_1.jsx)(components_1.Body, { className: "mx-auto my-auto bg-[#fff] font-sans", children: (0, jsx_runtime_1.jsxs)(components_1.Container, { className: "mx-auto my-[40px] max-w-[600px] border-transparent p-[20px] md:border-[#E8E7E1]", style: { borderStyle: 'solid', borderWidth: 1 }, children: [(0, jsx_runtime_1.jsx)(logo_1.Logo, {}), (0, jsx_runtime_1.jsx)(components_1.Heading, { className: "mx-0 my-[30px] p-0 text-center text-[24px] font-normal text-[#121212]", children: subjectText }), (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212]", children: ["Hi ", userName, ","] }), (0, jsx_runtime_1.jsx)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212]", children: getBodyText() }), (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212]", children: ["Your organization ", (0, jsx_runtime_1.jsx)("strong", { children: organizationName }), " requires all employees to review and accept this policy."] }), (0, jsx_runtime_1.jsx)(components_1.Section, { className: "mt-[32px] mb-[42px] text-center", children: (0, jsx_runtime_1.jsx)(components_1.Button, { className: "text-primary border border-solid border-[#121212] bg-transparent px-6 py-3 text-center text-[14px] font-medium text-[#121212] no-underline", href: link, children: "Review & Accept Policy" }) }), (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[14px] leading-[24px] break-all text-[#707070]", children: ["or copy and paste this URL into your browser", ' ', (0, jsx_runtime_1.jsx)(components_1.Link, { href: link, className: "text-[#707070] underline", children: link })] }), (0, jsx_runtime_1.jsx)("br", {}), (0, jsx_runtime_1.jsx)(components_1.Section, { children: (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[12px] leading-[24px] text-[#666666]", children: ["This notification was intended for ", (0, jsx_runtime_1.jsx)("span", { className: "text-[#121212]", children: email }), "."] }) }), (0, jsx_runtime_1.jsx)(unsubscribe_link_1.UnsubscribeLink, { email: email, unsubscribeUrl: (0, unsubscribe_1.getUnsubscribeUrl)(email) }), (0, jsx_runtime_1.jsx)("br", {}), (0, jsx_runtime_1.jsx)(footer_1.Footer, {})] }) })] }) }));
};
exports.PolicyNotificationEmail = PolicyNotificationEmail;
exports.default = exports.PolicyNotificationEmail;
//# sourceMappingURL=policy-notification.js.map