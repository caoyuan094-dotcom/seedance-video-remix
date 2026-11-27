import {NextRequest,NextResponse} from 'next/server';
export function middleware(request:NextRequest){
 const password=process.env.APP_PASSWORD;if(!password)return NextResponse.next();
 const auth=request.headers.get('authorization');let accepted=false;
 try{const decoded=atob(auth?.startsWith('Basic ')?auth.slice(6):'');accepted=decoded.slice(decoded.indexOf(':')+1)===password}catch{}
 if(accepted)return NextResponse.next();
 return new NextResponse('请输入工作空间访问密码',{status:401,headers:{'WWW-Authenticate':'Basic realm="Remix Studio", charset="UTF-8"'}});
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.svg).*)']};
