import { TestBed } from '@angular/core/testing';
import { TuiDialogService } from '@taiga-ui/core';
import { EMPTY, firstValueFrom } from 'rxjs';
import { SelectFileFromStoreModal } from './select-file-from-store.modal';

describe('SelectFileFromStoreModal', () => {
  it('returns cancel when the dialog is dismissed without a result', async () => {
    const open = vi.fn(() => EMPTY);
    TestBed.configureTestingModule({
      providers: [{ provide: TuiDialogService, useValue: { open } }],
    });

    const result = await firstValueFrom(TestBed.inject(SelectFileFromStoreModal).show());

    expect(result).toEqual({ option: 'cancel', url: null });
    expect(open).toHaveBeenCalledTimes(1);

    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ size: 'm' }));
  });
});
