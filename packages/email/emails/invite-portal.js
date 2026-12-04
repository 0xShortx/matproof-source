"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvitePortalEmail = void 0;
const jsx_runtime_1 = require("react/jsx-runtime");
const components_1 = require("@react-email/components");
const footer_1 = require("../components/footer");
const logo_1 = require("../components/logo");
const InvitePortalEmail = ({ email, inviteLink, organizationName }) => {
    return ((0, jsx_runtime_1.jsx)(components_1.Html, { children: (0, jsx_runtime_1.jsxs)(components_1.Tailwind, { children: [(0, jsx_runtime_1.jsxs)("head", { children: [(0, jsx_runtime_1.jsx)(components_1.Font, { fontFamily: "Geist", fallbackFontFamily: "Helvetica", webFont: {
                                url: 'https://app.matproof.com/fonts/geist/geist-sans-latin-400-normal.woff2',
                                format: 'woff2',
                            }, fontWeight: 400, fontStyle: "normal" }), (0, jsx_runtime_1.jsx)(components_1.Font, { fontFamily: "Geist", fallbackFontFamily: "Helvetica", webFont: {
                                url: 'https://app.matproof.com/fonts/geist/geist-sans-latin-500-normal.woff2',
                                format: 'woff2',
                            }, fontWeight: 500, fontStyle: "normal" })] }), (0, jsx_runtime_1.jsx)(components_1.Preview, { children: "You've been invited to the Matproof Portal" }), (0, jsx_runtime_1.jsx)(components_1.Body, { className: "mx-auto my-auto bg-[#fff] font-sans", children: (0, jsx_runtime_1.jsxs)(components_1.Container, { className: "mx-auto my-[40px] max-w-[600px] border-transparent p-[20px] md:border-[#E8E7E1]", style: { borderStyle: 'solid', borderWidth: 1 }, children: [(0, jsx_runtime_1.jsx)(logo_1.Logo, {}), (0, jsx_runtime_1.jsx)(components_1.Heading, { className: "mx-0 my-[30px] p-0 text-center text-[24px] font-normal text-[#121212]", children: "You've been invited to the Matproof Portal" }), (0, jsx_runtime_1.jsx)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212]", children: organizationName
                                    ? `${organizationName} has invited you to access their Matproof Portal.`
                                    : "You've been invited to access the Matproof Portal." }), (0, jsx_runtime_1.jsx)(components_1.Section, { className: "mt-[32px] mb-[42px] text-center", children: (0, jsx_runtime_1.jsx)(components_1.Button, { className: "text-primary border border-solid border-[#121212] bg-transparent px-6 py-3 text-center text-[14px] font-medium text-[#121212] no-underline", href: inviteLink, children: "Accept Invitation" }) }), (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[14px] leading-[24px] break-all text-[#707070]", children: ["or copy and paste this URL into your browser", ' ', (0, jsx_runtime_1.jsx)(components_1.Link, { href: inviteLink, className: "text-[#707070] underline", children: inviteLink })] }), (0, jsx_runtime_1.jsx)("br", {}), (0, jsx_runtime_1.jsx)(components_1.Section, { children: (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[12px] leading-[24px] text-[#666666]", children: ["This invitation was intended for ", (0, jsx_runtime_1.jsx)("span", { className: "text-[#121212]", children: email }), ".", ' '] }) }), (0, jsx_runtime_1.jsx)("br", {}), (0, jsx_runtime_1.jsx)(footer_1.Footer, {})] }) })] }) }));
};
exports.InvitePortalEmail = InvitePortalEmail;
exports.default = exports.InvitePortalEmail;
//# sourceMappingURL=invite-portal.js.map