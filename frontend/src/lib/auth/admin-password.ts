import policy from "../../../../backend/src/common/password-policy.json";
export const passwordRequirements = policy;
export function validateAdminPassword(password:string):string|null {
 if(password.length>128)return "Use 8-128 characters.";
 return policy.find(rule=>!new RegExp(rule.pattern,"s").test(password))?.message ?? null;
}
