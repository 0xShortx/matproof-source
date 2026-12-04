"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TrainingCompletedEmail = void 0;
const jsx_runtime_1 = require("react/jsx-runtime");
const components_1 = require("@react-email/components");
const footer_1 = require("../components/footer");
const logo_1 = require("../components/logo");
const unsubscribe_link_1 = require("../components/unsubscribe-link");
const unsubscribe_1 = require("../lib/unsubscribe");
const TrainingCompletedEmail = ({ email, userName, organizationName, completedAt, }) => {
    const formattedDate = new Date(completedAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
    return ((0, jsx_runtime_1.jsx)(components_1.Html, { children: (0, jsx_runtime_1.jsxs)(components_1.Tailwind, { children: [(0, jsx_runtime_1.jsxs)("head", { children: [(0, jsx_runtime_1.jsx)(components_1.Font, { fontFamily: "Geist", fallbackFontFamily: "Helvetica", webFont: {
                                url: 'https://app.matproof.ai/fonts/geist/geist-sans-latin-400-normal.woff2',
                                format: 'woff2',
                            }, fontWeight: 400, fontStyle: "normal" }), (0, jsx_runtime_1.jsx)(components_1.Font, { fontFamily: "Geist", fallbackFontFamily: "Helvetica", webFont: {
                                url: 'https://app.matproof.ai/fonts/geist/geist-sans-latin-500-normal.woff2',
                                format: 'woff2',
                            }, fontWeight: 500, fontStyle: "normal" })] }), (0, jsx_runtime_1.jsx)(components_1.Preview, { children: "Congratulations! You've completed your Security Awareness Training" }), (0, jsx_runtime_1.jsx)(components_1.Body, { className: "mx-auto my-auto bg-[#fff] font-sans", children: (0, jsx_runtime_1.jsxs)(components_1.Container, { className: "mx-auto my-[40px] max-w-[600px] border-transparent p-[20px] md:border-[#E8E7E1]", style: { borderStyle: 'solid', borderWidth: 1 }, children: [(0, jsx_runtime_1.jsx)(logo_1.Logo, {}), (0, jsx_runtime_1.jsx)(components_1.Heading, { className: "mx-0 my-[30px] p-0 text-center text-[24px] font-normal text-[#121212]", children: "Training Complete!" }), (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212]", children: ["Hi ", userName, ","] }), (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212]", children: ["Congratulations! You have successfully completed all Security Awareness Training modules for ", (0, jsx_runtime_1.jsx)("strong", { children: organizationName }), "."] }), (0, jsx_runtime_1.jsx)(components_1.Section, { className: "mt-[24px] mb-[24px] rounded-[8px] p-[24px] text-center", style: { backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0' }, children: (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "m-0 text-[16px] font-medium text-[#166534]", children: ["Completion Date: ", formattedDate] }) }), (0, jsx_runtime_1.jsx)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212]", children: "Your training completion certificate is attached to this email. Please save it for your records." }), (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212]", children: ["Thank you for your commitment to maintaining security awareness and helping protect", ' ', organizationName, "."] }), (0, jsx_runtime_1.jsx)("br", {}), (0, jsx_runtime_1.jsx)(components_1.Section, { children: (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[12px] leading-[24px] text-[#666666]", children: ["This notification was intended for ", (0, jsx_runtime_1.jsx)("span", { className: "text-[#121212]", children: email }), "."] }) }), (0, jsx_runtime_1.jsx)(unsubscribe_link_1.UnsubscribeLink, { email: email, unsubscribeUrl: (0, unsubscribe_1.getUnsubscribeUrl)(email) }), (0, jsx_runtime_1.jsx)("br", {}), (0, jsx_runtime_1.jsx)(footer_1.Footer, {})] }) })] }) }));
};
exports.TrainingCompletedEmail = TrainingCompletedEmail;
exports.default = exports.TrainingCompletedEmail;
//# sourceMappingURL=training-completed.js.map