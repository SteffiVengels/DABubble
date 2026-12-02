import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NmHeader } from './nm-header';

describe('NmHeader', () => {
  let component: NmHeader;
  let fixture: ComponentFixture<NmHeader>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NmHeader]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NmHeader);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
