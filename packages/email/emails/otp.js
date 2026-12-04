"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OTPVerificationEmail = void 0;
const jsx_runtime_1 = require("react/jsx-runtime");
const components_1 = require("@react-email/components");
const footer_1 = require("../components/footer");
const logo_1 = require("../components/logo");
const OTPVerificationEmail = ({ email, otp }) => {
    return ((0, jsx_runtime_1.jsx)(components_1.Html, { children: (0, jsx_runtime_1.jsxs)(components_1.Tailwind, { children: [(0, jsx_runtime_1.jsxs)("head", { children: [(0, jsx_runtime_1.jsx)(components_1.Font, { fontFamily: "Geist", fallbackFontFamily: "Helvetica", webFont: {
                                url: 'https://app.matproof.com/fonts/geist/geist-sans-latin-400-normal.woff2',
                                format: 'woff2',
                            }, fontWeight: 400, fontStyle: "normal" }), (0, jsx_runtime_1.jsx)(components_1.Font, { fontFamily: "Geist", fallbackFontFamily: "Helvetica", webFont: {
                                url: 'https://app.matproof.com/fonts/geist/geist-sans-latin-500-normal.woff2',
                                format: 'woff2',
                            }, fontWeight: 500, fontStyle: "normal" })] }), (0, jsx_runtime_1.jsx)(components_1.Preview, { children: "One-Time Password for Matproof" }), (0, jsx_runtime_1.jsx)(components_1.Body, { className: "mx-auto my-auto bg-[#fff] font-sans", children: (0, jsx_runtime_1.jsxs)(components_1.Container, { className: "mx-auto my-[40px] max-w-[600px] border-transparent p-[20px] md:border-[#E8E7E1]", style: { borderStyle: 'solid', borderWidth: 1 }, children: [(0, jsx_runtime_1.jsx)(logo_1.Logo, {}), (0, jsx_runtime_1.jsx)(components_1.Heading, { className: "mx-0 my-[30px] p-0 text-center text-[24px] font-normal text-[#121212]", children: "Your one-time password for Matproof" }), (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212]", children: ["Hey there,", (0, jsx_runtime_1.jsx)("br", {}), (0, jsx_runtime_1.jsx)("br", {}), "Your one-time password for Matproof is: ", otp, ". Please do not share this code with anyone."] }), (0, jsx_runtime_1.jsx)(components_1.Text, { className: "text-[14px] leading-[24px] text-[#121212]", children: "If you did not request this password, you can safely ignore this email. For support, please reach out to your IT / Security department." }), (0, jsx_runtime_1.jsx)("br", {}), (0, jsx_runtime_1.jsx)(components_1.Section, { children: (0, jsx_runtime_1.jsxs)(components_1.Text, { className: "text-[12px] leading-[24px] text-[#666666]", children: ["This one time password was intended for", ' ', (0, jsx_runtime_1.jsx)("span", { className: "text-[#121212]", children: email }), " and expires in 10 minutes."] }) }), (0, jsx_runtime_1.jsx)("br", {}), (0, jsx_runtime_1.jsx)(footer_1.Footer, {})] }) })] }) }));
};
exports.OTPVerificationEmail = OTPVerificationEmail;
//# sourceMappingURL=otp.js.map