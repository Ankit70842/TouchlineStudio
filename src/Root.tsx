import {Composition} from 'remotion';
import {FootballVideo} from './Video';
import {duration} from './model';
export const RemotionRoot = () => <Composition id="FootballVideo" component={FootballVideo} width={1080} height={1920} fps={30} durationInFrames={300} defaultProps={{project:{id:'studio',title:'A football story starts here.',format:'stat',brand:'TOUCHLINE',accent:'#ff784f',facts:'',conclusion:'',sources:[],scenes:[{id:'intro',kind:'headline',title:'A football story starts here.',body:'Create and edit your videos in the Touchline app.',seconds:10,rows:[]}],demonstration:true,version:1,createdAt:'',updatedAt:''}}} calculateMetadata={({props})=>({durationInFrames:Math.max(1,Math.round(duration(props.project)*30))})}/>;
