// 초성 퀴즈 기본 낱말. 저학년이 아는 두세 글자 낱말과 번역
import type { Translatable } from '../../core/types';

export interface Deck { id: string; name: string; words: Translatable[] }
const deck = (id: string, name: string, rows: string): Deck => ({ id, name, words: rows.trim().split('\n').map(r => {
  const [ko, ru, vi] = r.split('|').map(x => x.trim());
  return { ko, tr: { ru, vi } };
}) });

export const DECKS: Deck[] = [
  deck('animal', '동물', `
    토끼|кролик|con thỏ
    거북이|черепаха|con rùa
    호랑이|тигр|con hổ
    코끼리|слон|con voi
    기린|жираф|hươu cao cổ
    원숭이|обезьяна|con khỉ
    강아지|щенок|con chó con
    고양이|кошка|con mèo
    다람쥐|бурундук|con sóc chuột
    개구리|лягушка|con ếch
    나비|бабочка|con bướm
    사자|лев|sư tử
    돼지|свинья|con lợn
    펭귄|пингвин|chim cánh cụt
    고래|кит|cá voi
    오리|утка|con vịt`),
  deck('food', '음식', `
    김밥|кимбап|cơm cuộn rong biển
    떡볶이|токпокки|bánh gạo cay
    비빔밥|пибимпап|cơm trộn
    불고기|пулькоги|thịt nướng bulgogi
    라면|рамён|mì tôm
    만두|манду|há cảo
    국수|лапша|mì sợi
    사과|яблоко|quả táo
    수박|арбуз|dưa hấu
    딸기|клубника|dâu tây
    포도|виноград|quả nho
    바나나|банан|quả chuối
    우유|молоко|sữa
    달걀|яйцо|trứng gà
    당근|морковь|cà rốt
    감자|картофель|khoai tây`),
  deck('school', '학교', `
    연필|карандаш|bút chì
    지우개|ластик|cục tẩy
    가방|рюкзак|cặp sách
    책상|парта|bàn học
    의자|стул|cái ghế
    칠판|доска|bảng
    공책|тетрадь|quyển vở
    가위|ножницы|cái kéo
    색종이|цветная бумага|giấy màu
    교실|класс|lớp học
    운동장|спортплощадка|sân trường
    도서관|библиотека|thư viện
    급식실|столовая|nhà ăn
    보건실|медпункт|phòng y tế
    실내화|сменная обувь|giày đi trong nhà
    선생님|учитель|thầy cô giáo`),
  deck('nature', '자연·날씨', `
    하늘|небо|bầu trời
    구름|облако|đám mây
    무지개|радуга|cầu vồng
    바람|ветер|gió
    눈사람|снеговик|người tuyết
    바다|море|biển
    나무|дерево|cái cây
    꽃잎|лепесток|cánh hoa
    단풍잎|кленовый лист|lá phong
    번개|молния|tia chớp
    햇빛|солнечный свет|ánh nắng
    별자리|созвездие|chòm sao
    소나기|ливень|mưa rào
    모래|песок|cát
    폭포|водопад|thác nước
    씨앗|семя|hạt giống`),
  deck('job', '직업', `
    의사|врач|bác sĩ
    소방관|пожарный|lính cứu hỏa
    경찰관|полицейский|cảnh sát
    요리사|повар|đầu bếp
    가수|певец|ca sĩ
    화가|художник|họa sĩ
    농부|фермер|nông dân
    어부|рыбак|ngư dân
    간호사|медсестра|y tá
    과학자|учёный|nhà khoa học
    운동선수|спортсмен|vận động viên
    사육사|работник зоопарка|người chăm sóc thú
    미용사|парикмахер|thợ làm tóc
    조종사|пилот|phi công
    우주인|космонавт|phi hành gia
    기자|журналист|nhà báo`),
];
