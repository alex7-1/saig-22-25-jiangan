// 公开同桌只提交画题与语气编号，不向电脑传入自由指令或书案内容。
export const invitationThemes=['朱窗归燕','一渡江月','茶香入笺']
export const invitationVoices={yuan:'明快',wen:'沉稳',meng:'温柔',qiao:'机灵'}
export const validInvitation=(style,tone)=>Number.isInteger(style)&&style>=0&&style<invitationThemes.length&&Object.hasOwn(invitationVoices,tone)
