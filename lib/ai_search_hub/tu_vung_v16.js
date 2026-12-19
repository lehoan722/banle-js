// Mỗi cụm được chuẩn hóa rồi đi qua chính bộ lọc V2. Không gán cứng mã hàng.
import {chuanHoa as n} from '../online_ai_phan_loai.js';
export const nhom=[
 ['áo phông','áo thun|áo phông nam|áo phông hè|áo thun nam|áo phông cộc tay|áo thun ngắn tay|áo t shirt|t shirt|tshirt|tee|áo tee|áo phong|áo fông|phông nam'],
 ['áo phông cổ tròn','áo phông tròn|áo thun cổ tròn|áo thun tròn|phông cổ tròn|áo cổ tròn|crew neck tee|áo phông không cổ|áo thun không cổ|áo phông cổ chữ o'],
 ['áo phông cổ bẻ','polo|áo polo|áo cổ bẻ|áo phông bẻ|áo phông polo|áo thun polo|áo thun cổ bẻ|phông có cổ|áo phông có cổ|áo thun có cổ|áo phông cổ đức|áo cổ polo'],
 ['áo ba lỗ','tank top|tanktop|áo sát nách|áo 3 lỗ|áo không tay|áo may ô'],
 ['áo sơ mi','sơ mi|sơmi|somi|áo somi|áo sơmi|áo công sở|áo sơ mi nam|shirt'],
 ['áo sơ mi cộc tay','sơ mi cộc|sơ mi ngắn tay|sơ mi tay ngắn|sơ mi tay cộc|áo sơ mi ngắn tay|áo sơ mi tay ngắn|áo sơ mi cộc|sơ mi cộc tay'],
 ['áo sơ mi dài tay','sơ mi dài tay|sơ mi dài|áo sơ mi tay dài|sơ mi tay dài|áo sơ mi dài'],
 ['quần bò','quần jean|quần jeans|jeans|jean|quần jin|quần gin|quần denim|denim|quần bò nam|quần bò dài|quần jean nam|quầnbo'],
 ['quần bò rách','bò rách|quần jean rách|quần jeans rách|jean rách|quần bò xước|quần bò mài rách|ripped jeans|distressed jeans'],
 ['quần vải','quần âu|quần tây|quần công sở|quần đi làm|quần tây nam|quần vải nam|dress pants|trousers'],
 ['quần thô','quần kaki|kaki|quần ka ki|quần khaki|quần chinos|chinos|quần chất kaki'],
 ['quần short','quần đùi|quần soóc|quần sóoc|quần shorts|shorts|short nam|quần ngắn|sooc nam'],
 ['quần ngố','quần lửng|quần ngang gối|quần ngố nam'],
 ['quần nỉ','quần nỉ nam|sweatpants|quần jogger nỉ|quần thể thao nỉ'],
 ['áo khoác','khoác nam|jacket|áo jacket|áo khoác nam|áo khoác ngoài'],
 ['áo khoác gió','áo gió|áo khoác mỏng chắn gió|windbreaker|áo gió nam'],
 ['áo khoác phao','áo phao|khoác phao|áo phao nam|phao nam|puffer|áo chần bông'],
 ['áo khoác da','áo da|áo khoác da nam|leather jacket'],
 ['áo len','len nam|áo len nam|sweater len|áo dệt kim|áo len chui đầu'],
 ['áo len cổ tròn','len cổ tròn|len tròn|áo len tròn'],
 ['áo len cổ bẻ','len cổ bẻ|len bẻ|áo len polo|polo len'],
 ['áo len cộc tay','áo len cộc|len ngắn tay|len cộc tay|len cộc|len tay ngắn|áo len tay ngắn|áo len ngắn tay'],
 ['áo thu đông','áo giữ nhiệt|áo thu đông nam|áo mặc trong mùa đông'],
 ['áo thu đông cổ bẻ','thu đông bẻ|thu đông có cổ|thu đông cổ bẻ'],
 ['áo thu đông cổ tròn','thu đông tròn|thu đông cổ tròn'],
 ['bộ cộc','bộ hè|bộ ngắn tay|bộ thể thao cộc|bộ mùa hè|bộ thể thao hè|bộ cộc tay'],
 ['bộ dài khóa','bộ dài kéo khóa|bộ thể thao kéo khóa|bộ kéo khóa'],
 ['bộ dài chui','bộ chui đầu|bộ thể thao chui đầu|bộ dài chui đầu'],
 ['áo vest','áo vét|vest nam|áo vest nam|áo vec|blazer'],
 ['giày thể thao','giày sneaker|sneakers|sneaker|giày chạy bộ|giày chạy|giầy thể thao|giày thể thao nam|giày đi bộ|giày tập gym|giày thể dục'],
 ['giày da','giày tây|giầy tây|giầy da|giày công sở|giày da nam|giày âu|giày tây nam'],
 ['giày mọi','giày lười|giày bệt|giầy lười|giầy mọi|loafer|loafers|giày không dây'],
 ['giày sục','giầy sục|sục nam|giày hở gót|mule'],
 ['dép','dép nam|dép đi chơi|dép mùa hè'],
 ['thắt lưng','dây lưng|dây nịt|dây thắt lưng|thắt lưng nam|belt'],
 ['ví nam','bóp nam|ví da nam|ví tiền|ví đựng tiền|wallet'],
 ['mũ','nón|mũ nam|nón nam|mũ đội đầu'],
 ['quần sịp','quần lót nam|sịp nam|quần chip nam|quần xịp|quần boxer'],
 ['phụ kiện','phụ kiện nam|phụ kiện thời trang']
];
export const chiTiet=[
 ['in hình','hình|có hình|hình in|in họa tiết|họa tiết in|in ảnh|in hình ảnh|graphic|hình vẽ|in tranh|in hinh|print'],
 ['in chữ','có chữ|chữ in|in chữ cái|lettering'],
 ['logo nhỏ','logo bé|logo ngực nhỏ|hình nhỏ trước ngực'],
 ['in sau lưng','hình sau lưng|in phía sau|in lưng|hình ở lưng'],
 ['trơn','không hình|không in|không in hình|không họa tiết|không chữ|đơn sắc|basic|plain|một màu|màu trơn'],
 ['kẻ ngang','sọc ngang|kẻ sọc ngang|vằn ngang|sọc nằm|kẻ nằm'],
 ['kẻ dọc','sọc dọc|kẻ sọc dọc|sọc đứng|kẻ đứng|kẻ sọc đứng'],
 ['kẻ caro','ca rô|caro|kẻ ô|ô vuông|kẻ ca rô|kẻ ô vuông|checked'],
 ['rách gối','rạch gối|rách đầu gối|rách ở gối|rách phần gối|rách hai gối'],
 ['rách','xước rách|mài rách|rách nhẹ|ripped|distressed'],
 ['ống rộng','ống thụng|ống to|ống suông rộng|wide leg|ống rộng thùng thình'],
 ['ống đứng','ống thẳng|straight|straight fit|dáng đứng'],
 ['ống ôm','ống bó|bó ống|skinny|ôm chân'],
 ['form rộng','oversize|oversized|phom rộng|dáng rộng|rộng rãi|form rộng rãi|form thụng'],
 ['form vừa','regular fit|regular|phom vừa|dáng vừa|vừa người'],
 ['form ôm','slim fit|slimfit|phom ôm|ôm body|body fit|dáng ôm|ôm người'],
 ['có mũ','có nón|liền mũ|có chùm đầu|có mũ trùm'],
 ['kéo khóa','có khóa kéo|khóa kéo|zip|có khoá'],
 ['cổ tim','cổ chữ v|cổ v|v neck'],['cổ cao','cao cổ|cổ lọ|cổ đứng cao'],
 ['lưới','vải lưới|thoáng lưới|lưới thoáng|mesh'],['đế cao','độn đế|tăng chiều cao|đế dày'],
 ['xỏ ngón','kẹp ngón|tông lào'],['quai ngang','một quai|1 quai|quai bản ngang'],
 ['kẻ sọc','kẻ|có sọc|kẻ nhỏ|striped|stripes'],
 ['chấm bi','bi tròn|chấm tròn|polka dot|polka dots'],
 ['loang màu','loang|nhuộm loang|tie dye'],
 ['camo','rằn ri|lính|họa tiết lính|camouflage'],
 ['in lớn','hình to|in to|hình lớn|hình in to|hình in lớn|in bản to|graphic lớn'],
 ['in trước ngực','in ngực|in mặt trước|hình trước ngực|hình in trước ngực'],
 ['thêu','hình thêu|thêu hình|thêu họa tiết|embroidery|embroidered'],
 ['phối màu','phối hai màu|phối mảng|phối khác màu|color block|colorblock'],
 ['rách nhẹ','rách ít|ít rách|rách vừa phải|rách tí thôi|rách sơ'],
 ['bạc màu','mài bạc|bò bạc|phai màu|washed|wash bạc'],
 ['cạp cao','lưng cao|eo cao|high waist|high rise'],
 ['cạp chun','cạp thun|lưng chun|chun lưng|lưng thun|có chun|elastic waist'],
 ['dây rút','có dây rút|dây thắt eo|drawstring'],
 ['bo gấu','ống bo|bo ống|bo chân|bo lai|túm gấu|jogger'],
 ['túi hộp','túi bên hông|nhiều túi hộp|cargo|cargo pocket'],
 ['tay lỡ','tay lửng|lỡ tay|tay ngang khuỷu|tay quá khuỷu'],
 ['giấu khuy','khuy ẩn|nẹp che khuy|giấu cúc'],
 ['khuy bấm','cúc bấm|nút bấm|cúc dập'],
 ['hai quai','2 quai|hai dây|quai đôi'],
 ['quai hậu','có quai sau|quai sau|có quai gót|quai sau gót'],
 ['đế bằng','đế bệt|đế phẳng|đế thấp|flat sole'],
 ['buộc dây','thắt dây|có dây buộc|dây buộc|lace up'],
 ['khóa tự động','mặt tự động|khóa lăn|mặt lăn|khóa trượt'],
 ['đen','black|đen tuyền'],['trắng','white|trắng tinh'],['xanh','blue'],['đỏ','red'],['nâu','brown'],['kem','beige']
];
export const norm=n;
export const bang=rows=>rows.flatMap(([v,list])=>[...new Set([v,...list.split('|')].map(n))].filter(Boolean).map(k=>({k,v}))).sort((a,b)=>b.k.length-a.k.length);
export const meo=bang(chiTiet);

// Bổ sung một mô tả có cả loại hàng lẫn đặc điểm cho bộ xếp hạng ảnh.
export function moTaAnh(text){
 const q=' '+n(text)+' ',has=t=>q.includes(' '+t+' ');
 const loai=[['ao phong co tron','crew neck T-shirt'],['ao phong co be','polo shirt'],['ao phong','T-shirt'],['quan bo','denim jeans'],['ao so mi','button down shirt'],['ao len','knitted sweater'],['ao khoac','jacket'],['giay the thao','sneakers'],['giay da','leather shoes'],['quan short','shorts'],['quan','trousers'],['giay','shoes'],['dep','sandals']].find(([k])=>has(k));
 if(!loai)return '';
 const detail=q.replace(' '+loai[0]+' ',' ');
 const mods=[['co tron','crew neck'],['co be','polo collar'],['in hinh','graphic illustration print'],['in chu','printed lettering'],['in sau lung','print on the back'],['logo nho','small logo'],['ke ngang','horizontal stripes'],['ke doc','vertical stripes'],['ke caro','checkered pattern'],['in lon','large graphic print'],['in truoc nguc','front chest print'],['theu','embroidery'],['ke soc','stripes'],['cham bi','polka dots'],['loang mau','tie dye'],['camo','camouflage pattern'],['phoi mau','color block'],['bac mau','faded wash'],['cap cao','high waist'],['cap chun','elastic waistband'],['day rut','drawstring'],['bo gau','cuffed hems'],['tui hop','cargo pockets'],['tay lo','elbow length sleeves'],['giau khuy','concealed buttons'],['khuy bam','snap buttons'],['hai quai','two straps'],['quai hau','heel strap'],['de bang','flat sole'],['buoc day','laces'],['rach','ripped distressed fabric'],['ong rong','wide leg'],['ong om','skinny fit'],['ong dung','straight leg'],['luoi','mesh'],['co mu','hood'],['de cao','thick sole']].filter(([k])=>detail.includes(' '+k+' ')).map(x=>x[1]);
 if(detail.replace(' co tron ',' ').includes(' tron '))mods.push('plain solid color without graphics');
 return mods.length?'a product photo of '+loai[1]+' with '+mods.join(', '):'';
}
