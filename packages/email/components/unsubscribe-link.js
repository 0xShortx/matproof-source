"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnsubscribeLink = UnsubscribeLink;
const jsx_runtime_1 = require("react/jsx-runtime");
const components_1 = require("@react-email/components");
function UnsubscribeLink({ email, unsubscribeUrl }) {
    return ((0, jsx_runtime_1.jsx)(components_1.Section, { className: "mt-[24px]", children: (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[12px] leading-[18px] text-[#999999]", children: ["If you no longer wish to receive these notifications, you can", ' ', (0, jsx_runtime_1.jsx)(components_1.Link, { href: unsubscribeUrl, className: "text-[#999999] underline", children: "unsubscribe here" }), "."] }) }));
}
//# sourceMappingURL=unsubscribe-link.js.map