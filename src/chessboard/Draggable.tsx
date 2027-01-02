/*!
 * -------------------------------------------------------------------------- *
 *                                                                            *
 *    Kokopu-React - A React-based library of chess-related components.       *
 *    <https://www.npmjs.com/package/kokopu-react>                            *
 *    Copyright (C) 2021-2027  Yoann Le Montagner <yo35 -at- melix.net>       *
 *                                                                            *
 *    Kokopu-React is free software: you can redistribute it and/or           *
 *    modify it under the terms of the GNU Lesser General Public License      *
 *    as published by the Free Software Foundation, either version 3 of       *
 *    the License, or (at your option) any later version.                     *
 *                                                                            *
 *    Kokopu-React is distributed in the hope that it will be useful,         *
 *    but WITHOUT ANY WARRANTY; without even the implied warranty of          *
 *    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the            *
 *    GNU Lesser General Public License for more details.                     *
 *                                                                            *
 *    You should have received a copy of the GNU Lesser General               *
 *    Public License along with this program. If not, see                     *
 *    <http://www.gnu.org/licenses/>.                                         *
 *                                                                            *
 * -------------------------------------------------------------------------- */


import * as React from 'react';


interface DraggableProps {

    /**
     * Initial X coordinate of the handle.
     */
    x: number,

    /**
     * Initial Y coordinate of the handle.
     */
    y: number,

    /**
     * Width of the handle.
     */
    width: number,

    /**
     * Height of the handle.
     */
    height: number,

    /**
     * `true` if the handle corresponds to a draggable arrow, `false` if it corresponds to a draggable piece.
     */
    isArrowHandle: boolean,

    /**
     * Callback invoked when the drag starts. `x0` and `y0` correspond to the coordinates (relative to the hande)
     * at which the drag has been initiated.
     */
    onDragStart?: (x0: number, y0: number) => void,

    /**
     * Callback invoked during the drag. `dx` and `dy` correspond to the coordinates of the drag translation vector.
     */
    onDrag?: (dx: number, dy: number) => void,

    /**
     * Callback invoked when the drag stops. `dx` and `dy` correspond to the coordinates of the drag translation vector.
     */
    onDragStop?: (dx: number, dy: number) => void,

    /**
     * Callback invoked when the drag is canceled.
     */
    onDragCanceled?: () => void,
}


interface DragData {
    originX: number,
    originY: number,
}


interface PageCoordinates {
    pageX: number,
    pageY: number,
}


interface ClientCoordinates {
    clientX: number,
    clientY: number,
}


/**
 * Invisible SVG rectangular handle that captures drag events.
 */
export class Draggable extends React.Component<DraggableProps> {

    private innerRef = React.createRef<SVGRectElement>();
    private dragData?: DragData;

    // The window owning the handle element, i.e. the window in which mousemove/mouseup/touch* events actually occur.
    // This may differ from the global `window` when the component is rendered within an iframe (see #35),
    // in which case listeners must be attached to the iframe's window instead of the top-level one
    // (otherwise the corresponding events are never received).
    private dragWindow?: Window;

    private mouseDownListener = (evt: MouseEvent) => this.handleMouseDown(evt);
    private mouseMoveListener = (evt: MouseEvent) => this.handleMouseMove(evt);
    private mouseUpListener = (evt: MouseEvent) => this.handleMouseUp(evt);
    private touchStartListener = (evt: TouchEvent) => this.handleTouchStart(evt);
    private touchMoveListener = (evt: TouchEvent) => this.handleTouchMove(evt);
    private touchEndListener = (evt: TouchEvent) => this.handleTouchEnd(evt);
    private touchCancelListener = (evt: TouchEvent) => this.handleTouchCancel(evt);

    componentDidMount() {
        this.dragWindow = this.innerRef.current!.ownerDocument.defaultView ?? window;
        this.innerRef.current!.addEventListener('mousedown', this.mouseDownListener);
        this.dragWindow.addEventListener('mousemove', this.mouseMoveListener);
        this.dragWindow.addEventListener('mouseup', this.mouseUpListener);
        this.innerRef.current!.addEventListener('touchstart', this.touchStartListener, { passive: false });
        this.dragWindow.addEventListener('touchmove', this.touchMoveListener, { passive: false });
        this.dragWindow.addEventListener('touchend', this.touchEndListener);
        this.dragWindow.addEventListener('touchcancel', this.touchCancelListener);
    }

    componentWillUnmount() {
        this.innerRef.current!.removeEventListener('mousedown', this.mouseDownListener);
        this.dragWindow!.removeEventListener('mousemove', this.mouseMoveListener);
        this.dragWindow!.removeEventListener('mouseup', this.mouseUpListener);
        this.innerRef.current!.removeEventListener('touchstart', this.touchStartListener);
        this.dragWindow!.removeEventListener('touchmove', this.touchMoveListener);
        this.dragWindow!.removeEventListener('touchend', this.touchEndListener);
        this.dragWindow!.removeEventListener('touchcancel', this.touchCancelListener);
    }

    render() {
        const classNames = [
            'kokopu-handle',
            this.props.isArrowHandle ? 'kokopu-arrowDraggable' : 'kokopu-pieceDraggable',
        ];
        return (
            <rect
                ref={this.innerRef}
                className={classNames.join(' ')}
                x={this.props.x}
                y={this.props.y}
                width={this.props.width}
                height={this.props.height}
            />
        );
    }

    private handleTouchStart(evt: TouchEvent) {
        if (this.dragData || evt.touches.length !== 1) {
            return;
        }
        evt.preventDefault();
        this.doInitDrag(evt.target as Element, evt.touches[0]);
    }

    private handleTouchMove(evt: TouchEvent) {
        if (!this.dragData) {
            return;
        }
        evt.preventDefault();
        if (evt.touches.length === 1) {
            this.doUpdateDrag(evt.touches[0]);
        }
        else {
            this.doCancelDrag();
        }
    }

    private handleTouchEnd(evt: TouchEvent) {
        if (!this.dragData) {
            return;
        }
        evt.preventDefault();
        if (evt.touches.length === 0 && evt.changedTouches.length === 1) {
            this.doEndDrag(evt.changedTouches[0]);
        }
        else {
            this.doCancelDrag();
        }
    }

    private handleTouchCancel(evt: TouchEvent) {
        if (!this.dragData) {
            return;
        }
        evt.preventDefault();
        this.doCancelDrag();
    }

    private handleMouseDown(evt: MouseEvent) {
        if (this.dragData || evt.button !== 0) {
            return;
        }
        evt.preventDefault();
        this.doInitDrag(evt.target as Element, evt);
    }

    private handleMouseMove(evt: MouseEvent) {
        if (!this.dragData) {
            return;
        }
        evt.preventDefault();
        this.doUpdateDrag(evt);
    }

    private handleMouseUp(evt: MouseEvent) {
        if (!this.dragData) {
            return;
        }
        evt.preventDefault();
        this.doEndDrag(evt);
    }

    private doInitDrag(target: Element, { pageX, pageY, clientX, clientY }: PageCoordinates & ClientCoordinates) {
        this.dragData = {
            originX: pageX,
            originY: pageY,
        };
        const handleBoundary = target.getBoundingClientRect();
        const x0 = clientX - handleBoundary.left;
        const y0 = clientY - handleBoundary.top;
        if (this.props.onDragStart) {
            this.props.onDragStart(x0, y0);
        }
    }

    private doUpdateDrag({ pageX, pageY }: PageCoordinates) {
        const { originX, originY } = this.dragData!;
        if (this.props.onDrag) {
            this.props.onDrag(pageX - originX, pageY - originY);
        }
    }

    private doEndDrag({ pageX, pageY }: PageCoordinates) {
        const { originX, originY } = this.dragData!;
        this.dragData = undefined;
        if (this.props.onDragStop) {
            this.props.onDragStop(pageX - originX, pageY - originY);
        }
    }

    private doCancelDrag() {
        if (this.props.onDragCanceled) {
            this.props.onDragCanceled();
        }
    }
}
