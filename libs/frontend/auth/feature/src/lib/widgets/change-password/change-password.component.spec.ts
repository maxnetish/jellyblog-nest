import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChangePasswordComponent } from './change-password.component';
import { FormField, FormRoot } from '@angular/forms/signals';
import { TuiForm, TuiHeader } from '@taiga-ui/layout';
import {
  TuiButton,
  TuiErrorComponent,
  TuiErrorField,
  TuiIcon,
  TuiInputDirective,
  TuiLabel,
  TuiTextfieldComponent,
  TuiTitle,
} from '@taiga-ui/core';
import { TuiButtonLoading, TuiPassword } from '@taiga-ui/kit';

describe('ChangePasswordComponent', () => {
  let component: ChangePasswordComponent;
  let fixture: ComponentFixture<ChangePasswordComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ChangePasswordComponent,
        FormRoot,
        TuiForm,
        TuiHeader,
        TuiTitle,
        TuiErrorComponent,
        TuiErrorField,
        TuiIcon,
        TuiInputDirective,
        TuiLabel,
        TuiPassword,
        TuiTextfieldComponent,
        FormField,
        TuiButton,
        TuiButtonLoading,
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ChangePasswordComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
