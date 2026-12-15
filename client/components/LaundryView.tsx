// What is in the laundry, split into the loads to wash. A piece gets here when its care state is one that is not clean, from the
// wardrobe, from the editor or by wearing it through its states.

// React imports
import { useMemo } from 'react';

// TeaType
import { navigate } from '@teatype/hooks/useRoute';

// Components
import { Thumb } from '@/components/Thumb';
import { Button } from '@/ui/Button';

// Hooks
import type { tKnitpick } from '@/hooks/useKnitpick';

// Utility
import { planLoads } from '@/tools/laundry';

interface iLaundryViewProps {
    data: tKnitpick;
}

export const LaundryView = ({ data }: iLaundryViewProps) => {
    const pile = useMemo(
        () => data.clothes.rows.filter((clothing) => !clothing.archived && clothing.worn_state && data.stateById.get(clothing.worn_state)?.clean === false),
        [data.clothes.rows, data.stateById],
    );
    const loads = useMemo(() => planLoads(pile, data.categoryById), [data.categoryById, pile]);

    const wash = (ids: string[], message: string) => {
        data.wash(ids);
        data.success(message);
    };

    return (
        <div className='page'>
            <header className='page__head'>
                <h1>Laundry</h1>
                <span className='grow' />
                {pile.length > 0 && (
                    <Button theme='filled' onClick={() => wash(pile.map((clothing) => clothing.id), 'All washed')}>
                        All washed
                    </Button>
                )}
            </header>

            {!pile.length ? (
                <div className='empty'>
                    <h2>Nothing to wash</h2>
                    <p>Pieces you mark as laundry in the wardrobe, or wear through their care states, are collected here and split into loads.</p>
                    <div className='empty__actions'>
                        <Button onClick={() => navigate(['wardrobe'])}>Open the wardrobe</Button>
                    </div>
                </div>
            ) : (
                <>
                    <p className='muted laundry__lead'>
                        {pile.length} piece{pile.length === 1 ? '' : 's'} in {loads.length} load{loads.length === 1 ? '' : 's'}. Tap a piece when it is washed. This is a suggestion: the care label of a piece decides.
                    </p>
                    {loads.map((load) => (
                        <section key={load.id} className='block laundry__load'>
                            <div className='block__head'>
                                <h2>
                                    {load.title} · {load.items.length}
                                </h2>
                                <Button
                                    size='small'
                                    onClick={() =>
                                        wash(
                                            load.items.map((clothing) => clothing.id),
                                            `${load.title} washed`,
                                        )
                                    }
                                >
                                    Washed
                                </Button>
                            </div>
                            <p className='laundry__program'>
                                <b>{load.program}</b>
                                {load.id !== 'hand' && <span className='muted'> · about {load.kilos < 1 ? '<1' : Math.round(load.kilos * 10) / 10} kg{load.kilos > 6 ? ', split it in two' : ''}</span>}
                            </p>
                            <ul className='laundry__tips muted'>
                                {load.tips.map((tip) => (
                                    <li key={tip}>{tip}</li>
                                ))}
                            </ul>
                            <div className='pick pick--small'>
                                {load.items.map((clothing) => (
                                    <button key={clothing.id} className='pick__piece' title='Washed' onClick={() => wash([clothing.id], `${clothing.name} washed`)}>
                                        <Thumb image={clothing.thumbnail} name={clothing.name} size='fill' />
                                        <span>{clothing.name}</span>
                                    </button>
                                ))}
                            </div>
                        </section>
                    ))}
                </>
            )}
        </div>
    );
};
