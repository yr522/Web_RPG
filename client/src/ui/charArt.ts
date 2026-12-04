// 캐릭터 선택·생성 화면 그림 모음: 직업별 일러스트·배경·단상
import type { ClassId } from '@shared/data/classes';
import type { Gender } from '@shared/sim/save';
import warriorM from '../../../assets/img/banner/swordsman_male_none_background.png';
import warriorF from '../../../assets/temp/fighter_banner_F.png';
import mageM from '../../../assets/img/banner/magician_male_none_background.png';
import mageF from '../../../assets/img/banner/magician_female_none_background.png';
import archerM from '../../../assets/temp/archer_banner_M.png';
import archerF from '../../../assets/temp/archer_banner_F.png';
import selectWarrior from '../../../assets/img/ui/charselect/select_warrior.png';
import selectMage from '../../../assets/img/ui/charselect/select_mage.png';
import selectArcher from '../../../assets/img/ui/charselect/select_archer.png';
import createWarrior from '../../../assets/img/ui/charselect/create_warrior.png';
import createMage from '../../../assets/img/ui/charselect/create_mage.png';
import createArcher from '../../../assets/img/ui/charselect/create_archer.png';
import pedestalWarrior from '../../../assets/img/ui/charselect/pedestal_warrior.png';
import pedestalMage from '../../../assets/img/ui/charselect/pedestal_mage.png';
import pedestalArcher from '../../../assets/img/ui/charselect/pedestal_archer.png';

export const BANNERS: Record<ClassId, Record<Gender, string>> = {
  warrior: { M: warriorM, F: warriorF },
  mage: { M: mageM, F: mageF },
  archer: { M: archerM, F: archerF },
};
/** 생성 화면 일러스트 높이 (화면 높이 vh). 1 화면보다 크게 해서 아래는 화면 밖으로 잘림. 그림마다 여백·비율이 달라 따로 둠 */
export const BANNER_H: Record<ClassId, Record<Gender, number>> = {
  warrior: { M: 170, F: 130 },
  mage: { M: 135, F: 135 },
  archer: { M: 130, F: 130 },
};
/** 배경이 불투명한 임시 배너 (가장자리를 흐려서 보여 줌) */
export const BOXED_BANNERS: string[] = [warriorF, archerM, archerF];
export const SELECT_BG: Record<ClassId, string> = { warrior: selectWarrior, mage: selectMage, archer: selectArcher };
export const CREATE_BG: Record<ClassId, string> = { warrior: createWarrior, mage: createMage, archer: createArcher };
/** 단상 그림 + 그림 높이에서 윗면(발이 닿는 줄)의 위치 비율 */
export const PEDESTAL: Record<ClassId, { url: string; top: number }> = {
  warrior: { url: pedestalWarrior, top: 0.13 },
  mage: { url: pedestalMage, top: 0.24 },
  archer: { url: pedestalArcher, top: 0.12 },
};
/** 생성 화면 배경의 큰 영어 직업명 */
export const CLASS_EN: Record<ClassId, string> = { warrior: 'SWORDSMAN', mage: 'MAGE', archer: 'ARCHER' };
