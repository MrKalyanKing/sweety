export interface User extends Record<string,unknown>{id:string;name:string;email:string;role:'patient'}
export interface UserWithPassword extends User {password_hash:string}
