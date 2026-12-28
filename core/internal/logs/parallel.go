package logs

import (
	"context"
	"runtime"
	"sync"
	"sync/atomic"
)

// maxReaders bounds how many logs ReadInOrder reads at once: the agents and the rest of the machine go on working.
const maxReaders = 4

// ReadInOrder calls read once for each index below n, on up to half the processors and at most maxReaders goroutines,
// and hands every result to each on the calling goroutine, in index order. It stops at the first error of each, or
// when ctx ends, and returns that error once no read is running any more. A panic in read goes on in the caller, where
// the RPC server answers it with an error instead of losing the core.
func ReadInOrder[T any](ctx context.Context, n int, read func(ctx context.Context, i int) T, each func(i int, got T) error) error {
	if n <= 0 {
		return ctx.Err()
	}
	reading, stop := context.WithCancel(ctx)
	defer stop()
	results := make([]T, n)
	ready := make([]chan struct{}, n)
	for i := range ready {
		ready[i] = make(chan struct{})
	}
	var next atomic.Int64
	var wg sync.WaitGroup
	var once sync.Once
	var crash any
	crashed := make(chan struct{})
	for range max(1, min(maxReaders, runtime.GOMAXPROCS(0)/2, n)) {
		wg.Go(func() {
			defer func() {
				if p := recover(); p != nil {
					once.Do(func() { crash = p; close(crashed) })
					stop()
				}
			}()
			for reading.Err() == nil {
				i := int(next.Add(1)) - 1
				if i >= n {
					return
				}
				results[i] = read(reading, i)
				close(ready[i])
			}
		})
	}
	err := func() error {
		for i := range n {
			select {
			case <-ready[i]:
			case <-crashed:
				return nil
			case <-ctx.Done():
				return ctx.Err()
			}
			if err := ctx.Err(); err != nil {
				return err
			}
			if err := each(i, results[i]); err != nil {
				return err
			}
			var none T
			results[i] = none
		}
		return nil
	}()
	stop()
	wg.Wait()
	if crash != nil {
		panic(crash)
	}
	return err
}
