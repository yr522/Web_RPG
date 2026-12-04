import { EMBER } from '@shared/data/job';
import { isEmber } from '@shared/rules/job';
import type { Session } from '../session/LocalSession';
import { el } from './Dialog';
import { PanelWindow } from './PanelWindow';

export class GrowthWindow extends PanelWindow {
  constructor(private session: Session) {
    super('내면의 씨앗', 'groww', [], '');
  }

  open() {
    if (isEmber(this.session.save)) super.open();
  }

  update() {
    if (!isEmber(this.session.save)) this.close();
    else super.update();
  }

  protected signature() { return EMBER.name; }

  protected render() {
    const view = el('div', 'gw-view');
    view.setAttribute('aria-hidden', 'true');
    for (const [i, angle] of [-112, -73, -37, 0, 37, 73, 112].entries()) {
      const petal = el('i', 'gw-petal');
      petal.style.setProperty('--angle', `${angle}deg`);
      petal.style.animationDelay = `${Math.abs(i - 3) * 90}ms`;
      view.append(petal);
    }
    view.append(el('i', 'gw-seed'));
    const side = el('div', 'gw-side');
    side.append(el('strong', '', EMBER.name), el('span', '', `공격력 +${Math.round(EMBER.atk * 100)}%`));
    this.body.replaceChildren(view, side);
  }
}
